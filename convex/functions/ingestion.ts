"use node"

import { createHash, randomUUID } from "node:crypto"
import { gzipSync, gunzipSync } from "node:zlib"
import { z } from "zod"
import { privateAction } from "../lib/crpc"
import { createStoreCaller } from "./generated/store.runtime"
import { createIngestionCaller } from "./generated/ingestion.runtime"
import {
  ACTIVE_LEAGUES,
  DAY,
  HOUR,
  exchangeSchema,
  priceMarkets,
  retryDelay,
  toPairs,
} from "../../shared/economy"
import type { Id } from "./_generated/dataModel"

async function boundedBody(response: Response): Promise<Uint8Array> {
  const reader = response.body?.getReader()
  if (!reader) throw new Error("Missing response body")
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 12 * 1024 * 1024)
        throw new Error("Feed exceeded 12 MiB safety bound")
      chunks.push(value)
    }
  } finally {
    await reader.cancel()
  }
  return Buffer.concat(chunks)
}

export const ingest = privateAction
  .input(
    z.object({
      hour: z.number().int().optional(),
      remaining: z.number().int().min(1).max(48).optional(),
    })
  )
  .action(async ({ ctx, input }) => {
    const automatic = input.hour === undefined
    if (automatic && process.env.COLLECTOR_ENABLED !== "true")
      return { status: "paused" }
    const store = createStoreCaller(ctx)
    const state = await store.state()
    if (state && state.failures >= 5)
      return {
        status: "error",
        message:
          "Collector circuit is open; inspect lastError and reset after fixing the cause.",
      }
    const latestComplete = Math.floor(Date.now() / 1000 / HOUR) * HOUR - HOUR
    if (automatic && state && state.cursor > latestComplete)
      return { status: "caught-up" }
    // Seed enough history for 24h changes on first startup, then resume the cursor.
    // A long outage recovers the available eight-day window and records the gap.
    const earliest = latestComplete - 8 * DAY
    if (automatic && state && state.cursor < earliest)
      console.warn(
        JSON.stringify({
          event: "history-gap",
          from: state.cursor,
          to: earliest,
        })
      )
    const hour =
      input.hour ??
      Math.max(state?.cursor ?? latestComplete - 29 * HOUR, earliest)
    const remaining = input.remaining ?? (automatic ? 48 : 1)
    if (
      hour % HOUR !== 0 ||
      hour > latestComplete ||
      hour < latestComplete - 8 * DAY
    )
      throw new Error("Hour outside bounded retention window")
    const token = randomUUID()
    const startedAt = Date.now()
    if (!(await store.acquire({ hour, token }))) {
      // Administrative backfill resumes after a lease or rate-limit pause.
      if (!automatic && (state?.failures ?? 0) < 5)
        await createIngestionCaller(ctx)
          .schedule.after(
            Math.max(
              5000,
              (state?.nextAllowedAt ?? 0) - Date.now(),
              (state?.leaseUntil ?? 0) - Date.now()
            )
          )
          .ingest(input)
      return { status: "busy" }
    }
    let next = hour
    let delay = 5000
    // Set when GGG is unreachable, overloaded or rate limiting rather than
    // returning data this collector cannot process.
    let transient = false
    try {
      const previous = await store.imported({ hour })
      if (previous?.status !== "complete") {
        let raw: Uint8Array
        let archive = previous?.archive
        if (archive) {
          const blob = await ctx.storage.get(archive as Id<"_storage">)
          if (!blob)
            throw new Error("Archive missing; review import before retry")
          raw = gunzipSync(Buffer.from(await blob.arrayBuffer()))
        } else {
          const response = await fetch(
            `https://web.poecdn.com/api/currency-exchange/poe2/${hour}`,
            {
              headers: {
                "User-Agent": `exile.sh/0.1.0 (contact: ${process.env.GGG_CONTACT ?? "hello@natedunn.net"})`,
              },
              signal: AbortSignal.timeout(30_000),
            }
          ).catch((error: unknown) => {
            transient = true
            throw error
          })
          delay = retryDelay(
            response.headers,
            response.status,
            state?.failures ?? 0
          )
          if (response.status !== 200) {
            transient = response.status === 429 || response.status >= 500
            throw new Error(`GGG HTTP ${response.status}`)
          }
          raw = await boundedBody(response)
        }
        const feed = exchangeSchema.parse(
          JSON.parse(Buffer.from(raw).toString("utf8"))
        )
        if (feed.next_change_id === hour) {
          await store.release({
            token,
            cursor: hour,
            error: "",
            nextAllowedAt: (latestComplete + 2 * HOUR) * 1000,
          })
          return { status: "caught-up" }
        }
        if (feed.next_change_id !== hour + HOUR)
          throw new Error(
            "Unexpected cursor progression; manual review required"
          )
        const keys = new Set<string>()
        for (const m of feed.markets) {
          const key = `${m.league}:${m.market_id}`
          if (keys.has(key)) throw new Error("Duplicate market in source hour")
          keys.add(key)
        }
        const leagues = ACTIVE_LEAGUES.map((league) => {
          const markets = feed.markets.filter((m) => m.league === league)
          return {
            league,
            prices: priceMarkets(markets),
            pairs: toPairs(markets),
          }
        })
        const chunks = leagues.flatMap((l) =>
          Array.from({ length: Math.ceil(l.prices.length / 80) }, (_, i) => ({
            league: l.league,
            prices: l.prices.slice(i * 80, (i + 1) * 80),
          }))
        )
        if (!archive)
          archive = await ctx.storage.store(
            new Blob([new Uint8Array(gzipSync(raw))], {
              type: "application/gzip",
            })
          )
        await store.begin({
          hour,
          archive,
          hash: createHash("sha256").update(raw).digest("hex"),
          bytes: raw.byteLength,
          marketCount: feed.markets.length,
          expectedChunks: chunks.length,
        })
        for (const [chunk, batch] of chunks.entries())
          await store.writeChunk({ hour, chunk, ...batch })
        for (const league of leagues)
          await store.publishLeague({ hour, ...league })
        await store.complete({ hour })
      }
      next = hour + HOUR
      await store.release({
        token,
        cursor: next,
        nextAllowedAt: Date.now() + delay,
        error: "",
      })
      if (remaining > 1 && next <= latestComplete) {
        await createIngestionCaller(ctx)
          .schedule.after(delay)
          .ingest({
            ...(automatic ? {} : { hour: next }),
            remaining: remaining - 1,
          })
      }
      console.info(
        JSON.stringify({
          event: "ingestion-complete",
          hour,
          durationMs: Date.now() - startedAt,
        })
      )
      return { status: "complete", hour }
    } catch (error) {
      // A timeout has no response headers, and parsing/storage errors may follow
      // a 200 response. Back off every failure before trying this hour again.
      delay = Math.max(
        delay,
        retryDelay(new Headers(), 0, state?.failures ?? 0)
      )
      const message =
        error instanceof Error
          ? error.message.slice(0, 300)
          : "Unknown ingestion error"
      await store.release({
        token,
        cursor: next,
        nextAllowedAt: Date.now() + delay,
        error: message,
        transient,
      })
      if ((state?.failures ?? 0) < 4)
        await createIngestionCaller(ctx)
          .schedule.after(delay)
          .ingest({ ...input, ...(automatic ? {} : { hour }), remaining })
      console.error(
        JSON.stringify({ event: "ingestion-failed", hour, message, transient })
      )
      return { status: "error", hour, message }
    }
  })

// Bounded, idempotent per-league replay for hours already marked complete
// (e.g. recovering new-league launch hours from archived raw feeds without
// resetting the global cursor or modifying other leagues).
export const replayLeagues = privateAction
  .input(
    z.object({
      fromHour: z.number().int(),
      toHour: z.number().int(),
      leagues: z.array(z.enum(ACTIVE_LEAGUES)).min(1),
    })
  )
  .action(async ({ ctx, input }) => {
    const latestComplete = Math.floor(Date.now() / 1000 / HOUR) * HOUR - HOUR
    const earliest = latestComplete - 8 * DAY
    if (
      input.fromHour % HOUR !== 0 ||
      input.toHour % HOUR !== 0 ||
      input.fromHour > input.toHour ||
      input.toHour > latestComplete ||
      input.fromHour < earliest
    )
      throw new Error("Replay range outside bounded retention window")
    const hoursCount = (input.toHour - input.fromHour) / HOUR + 1
    if (hoursCount > 48)
      throw new Error("Replay batch exceeds 48-hour safety bound")

    const store = createStoreCaller(ctx)
    const targetLeagues = [...new Set(input.leagues)]
    let replayed = 0
    let fromArchive = 0
    let fromUpstream = 0

    for (let hour = input.fromHour; hour <= input.toHour; hour += HOUR) {
      const existing = await store.imported({ hour })
      let raw: Uint8Array
      if (existing?.archive) {
        const blob = await ctx.storage.get(existing.archive as Id<"_storage">)
        if (!blob) throw new Error(`Archive missing for hour ${hour}`)
        raw = gunzipSync(Buffer.from(await blob.arrayBuffer()))
        fromArchive += 1
      } else {
        const response = await fetch(
          `https://web.poecdn.com/api/currency-exchange/poe2/${hour}`,
          {
            headers: {
              "User-Agent": `exile.sh/0.1.0 (contact: ${process.env.GGG_CONTACT ?? "hello@natedunn.net"})`,
            },
            signal: AbortSignal.timeout(30_000),
          }
        )
        if (response.status !== 200)
          throw new Error(`GGG HTTP ${response.status} during replay ${hour}`)
        raw = await boundedBody(response)
        fromUpstream += 1
      }
      const feed = exchangeSchema.parse(
        JSON.parse(Buffer.from(raw).toString("utf8"))
      )
      for (const league of targetLeagues) {
        const markets = feed.markets.filter((m) => m.league === league)
        const prices = priceMarkets(markets)
        const pairs = toPairs(markets)
        for (let i = 0; i < prices.length; i += 80) {
          await store.writeLeagueChunk({
            hour,
            league,
            prices: prices.slice(i, i + 80),
          })
        }
        await store.publishLeagueSnapshot({ hour, league, prices, pairs })
      }
      replayed += 1
    }
    return { status: "complete", replayed, fromArchive, fromUpstream }
  })
