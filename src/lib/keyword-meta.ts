import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { buildKeywordDirectory } from "../../shared/keywords"

export const getKeywordMeta = createServerFn({ method: "GET" })
  .validator(
    z.object({
      slug: z.string().max(200),
      releaseId: z
        .string()
        .regex(/^[a-z0-9][a-z0-9-]{2,79}$/)
        .default("legacy"),
    })
  )
  .handler(async ({ data }) => {
    const { keywordSnapshot } = await import("./assets.server")
    const snapshot = await keywordSnapshot(data.releaseId)
    const directory = buildKeywordDirectory({ keywords: snapshot.keywords })
    const entry = directory.bySlug.get(data.slug)
    if (!entry) return null
    return {
      key: entry.key,
      slug: entry.slug,
      term: entry.term,
      description: entry.plainDefinition,
    }
  })
