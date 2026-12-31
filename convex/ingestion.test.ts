/// <reference types="vite/client" />
import { afterEach, expect, test, vi } from "vitest"
import { convexTest } from "convex-test"
import schema from "./functions/schema"
import { internal } from "./functions/_generated/api"
import { HOUR, DAY } from "../shared/economy"
import type { FunctionArgs } from "convex/server"
import type { ActionCtx } from "./functions/_generated/server"
// Generated kitcn callers use CommonJS require, unavailable in Vitest's TS module
// loader. Only replace transport; execute the real queries/mutations/actions.
vi.mock("./functions/generated/store.runtime", () => ({
  createStoreCaller: (ctx: ActionCtx) => ({
    state: () => ctx.runQuery(internal.store.state, {}),
    imported: (args: { hour: number }) =>
      ctx.runQuery(internal.store.imported, args),
    acquire: (args: { hour: number; token: string }) =>
      ctx.runMutation(internal.store.acquire, args),
    release: (args: {
      token: string
      cursor: number
      nextAllowedAt: number
      error: string
      transient?: boolean
    }) => ctx.runMutation(internal.store.release, args),
    begin: (args: FunctionArgs<typeof internal.store.begin>) =>
      ctx.runMutation(internal.store.begin, args),
    writeChunk: (args: FunctionArgs<typeof internal.store.writeChunk>) =>
      ctx.runMutation(internal.store.writeChunk, args),
    publishLeague: (args: FunctionArgs<typeof internal.store.publishLeague>) =>
      ctx.runMutation(internal.store.publishLeague, args),
    complete: (args: { hour: number }) =>
      ctx.runMutation(internal.store.complete, args),
    writeLeagueChunk: (
      args: FunctionArgs<typeof internal.store.writeLeagueChunk>
    ) => ctx.runMutation(internal.store.writeLeagueChunk, args),
    publishLeagueSnapshot: (
      args: FunctionArgs<typeof internal.store.publishLeagueSnapshot>
    ) => ctx.runMutation(internal.store.publishLeagueSnapshot, args),
  }),
}))
vi.mock("./functions/generated/ingestion.runtime", () => ({
  createIngestionCaller: (ctx: ActionCtx) => ({
    schedule: {
      after: (delay: number) => ({
        ingest: (args: { hour?: number; remaining?: number }) =>
          ctx.scheduler.runAfter(delay, internal.ingestion.ingest, args),
      }),
    },
  }),
}))
const modules = import.meta.glob("./functions/**/*.ts")
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
function setup() {
  vi.useFakeTimers()
  vi.stubEnv("COLLECTOR_ENABLED", "true")
  const at = Math.floor(Date.now() / 1000 / HOUR) * HOUR - HOUR
  const fetcher = vi.fn(
    async (url: string) =>
      new Response(
        JSON.stringify({
          next_change_id: Number(url.split("/").at(-1)) + HOUR,
          markets: [],
        }),
        { status: 200 }
      )
  )
  vi.stubGlobal("fetch", fetcher)
  return { t: convexTest(schema, modules), at, fetcher }
}
test("cold startup imports 30 hours through scheduled continuations; redeploy does not refetch", async () => {
  const { t, at, fetcher } = setup()
  expect(await t.action(internal.ingestion.ingest, {})).toMatchObject({
    status: "complete",
    hour: at - 29 * HOUR,
  })
  // Advance only scheduled timers; polling must not manufacture extra elapsed hours.
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  expect(fetcher).toHaveBeenCalledTimes(30)
  expect((await t.query(internal.store.state, {}))?.cursor).toBe(at + HOUR)
  expect(await t.action(internal.ingestion.ingest, {})).toMatchObject({
    status: "caught-up",
  })
  expect(fetcher).toHaveBeenCalledTimes(30)
})
test("queued automatic work honors pause and resumes from its cursor", async () => {
  const { t, fetcher } = setup()
  await t.action(internal.ingestion.ingest, {})
  vi.stubEnv("COLLECTOR_ENABLED", "false")
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  expect(fetcher).toHaveBeenCalledTimes(1)
  vi.stubEnv("COLLECTOR_ENABLED", "true")
  await t.action(internal.ingestion.ingest, { remaining: 2 })
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  expect(fetcher).toHaveBeenCalledTimes(3)
})
test("outages older than the import window recover a bounded batch instead of throwing forever", async () => {
  const { t, at, fetcher } = setup()
  await t.mutation(internal.store.acquire, {
    hour: at - 12 * DAY,
    token: "fixture",
  })
  await t.mutation(internal.store.release, {
    token: "fixture",
    cursor: at - 12 * DAY,
    nextAllowedAt: 0,
    error: "",
  })
  expect(
    await t.action(internal.ingestion.ingest, { remaining: 2 })
  ).toMatchObject({ status: "complete", hour: at - 8 * DAY })
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  expect(fetcher).toHaveBeenCalledTimes(2)
})

test("automatic catch-up caps each batch at 48 hours", async () => {
  const { t, at, fetcher } = setup()
  await t.mutation(internal.store.acquire, {
    hour: at - 80 * HOUR,
    token: "fixture",
  })
  await t.mutation(internal.store.release, {
    token: "fixture",
    cursor: at - 80 * HOUR,
    nextAllowedAt: 0,
    error: "",
  })
  await t.action(internal.ingestion.ingest, {})
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  expect(fetcher).toHaveBeenCalledTimes(48)
  expect((await t.query(internal.store.state, {}))?.cursor).toBe(at - 32 * HOUR)
})

test("end of upstream history waits for the next boundary without advancing or retrying", async () => {
  const { t, at, fetcher } = setup()
  fetcher.mockImplementation(
    async (url: string) =>
      new Response(
        JSON.stringify({
          next_change_id: Number(url.split("/").at(-1)),
          markets: [],
        }),
        { status: 200 }
      )
  )
  expect(await t.action(internal.ingestion.ingest, {})).toMatchObject({
    status: "caught-up",
  })
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect((await t.query(internal.store.state, {}))?.nextAllowedAt).toBe(
    (at + 2 * HOUR) * 1000
  )
})

test("a timed-out fetch waits a minute before its first retry", async () => {
  const { t, fetcher } = setup()
  fetcher.mockRejectedValue(
    new Error("The operation was aborted due to timeout")
  )
  const now = Date.now()
  expect(await t.action(internal.ingestion.ingest, {})).toMatchObject({
    status: "error",
  })
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(await t.query(internal.store.state, {})).toMatchObject({
    failures: 1,
    nextAllowedAt: now + 60_000,
  })
})

test("an upstream outage never opens the circuit and recovers by itself", async () => {
  const { t, at, fetcher } = setup()
  const ok = fetcher.getMockImplementation()!
  fetcher.mockImplementation(async () => new Response("", { status: 503 }))
  await t.action(internal.ingestion.ingest, {})
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  // The first attempt plus four quick retries, then the hourly cron takes over.
  expect(fetcher).toHaveBeenCalledTimes(5)
  for (let tick = 0; tick < 3; tick++) {
    vi.advanceTimersByTime(HOUR * 1000)
    await t.action(internal.ingestion.ingest, {})
  }
  expect(await t.query(internal.store.state, {})).toMatchObject({
    failures: 4,
    lastError: "GGG HTTP 503",
  })
  fetcher.mockImplementation(ok)
  vi.advanceTimersByTime(HOUR * 1000)
  expect(await t.action(internal.ingestion.ingest, {})).toMatchObject({
    status: "complete",
    hour: at - 29 * HOUR,
  })
  expect((await t.query(internal.store.state, {}))?.failures).toBe(0)
})

test("unprocessable source data still opens the circuit", async () => {
  const { t, fetcher } = setup()
  fetcher.mockImplementation(async () => new Response("{}", { status: 200 }))
  await t.action(internal.ingestion.ingest, {})
  await t.finishAllScheduledFunctions(() => vi.runOnlyPendingTimers())
  expect(fetcher).toHaveBeenCalledTimes(5)
  vi.advanceTimersByTime(HOUR * 1000)
  expect(await t.action(internal.ingestion.ingest, {})).toMatchObject({
    status: "error",
    message: expect.stringContaining("circuit is open"),
  })
  expect(fetcher).toHaveBeenCalledTimes(5)
})

test("replayLeagues recovers completed hours from archives without resetting cursor or duplicating points", async () => {
  const { t, at, fetcher } = setup()
  const divine = "Metadata/Items/Currency/CurrencyModValues"
  const exalted = "Metadata/Items/Currency/CurrencyAddModToRare"
  fetcher.mockImplementation(
    async (url: string) =>
      new Response(
        JSON.stringify({
          next_change_id: Number(url.split("/").at(-1)) + HOUR,
          markets: [
            {
              league: "Conquerors of Wraeclast",
              market_id: `${exalted}|${divine}`,
              market_pair: [exalted, divine],
              volume_traded: { [exalted]: 200, [divine]: 2 },
              lowest_stock: { [exalted]: 10, [divine]: 1 },
              highest_stock: { [exalted]: 20, [divine]: 2 },
              lowest_ratio: { [exalted]: 100, [divine]: 1 },
              highest_ratio: { [exalted]: 100, [divine]: 1 },
            },
          ],
        }),
        { status: 200 }
      )
  )
  await t.action(internal.ingestion.ingest, { hour: at, remaining: 1 })
  const cursorBefore = (await t.query(internal.store.state, {}))?.cursor
  const callsBefore = fetcher.mock.calls.length

  const result = await t.action(internal.ingestion.replayLeagues, {
    fromHour: at,
    toHour: at,
    leagues: ["Conquerors of Wraeclast"],
  })
  expect(result).toEqual({
    status: "complete",
    replayed: 1,
    fromArchive: 1,
    fromUpstream: 0,
  })
  expect(fetcher.mock.calls.length).toBe(callsBefore)
  expect((await t.query(internal.store.state, {}))?.cursor).toBe(cursorBefore)

  const points = await t.run((ctx) => ctx.db.query("history").collect())
  const divineRow = points.find(
    (r) => r.league === "Conquerors of Wraeclast" && r.item === divine
  )
  expect(divineRow?.points).toHaveLength(1)
  expect(divineRow?.points[0]?.[1]).toBe(100)
})
