import {
  createFileRoute,
  Outlet,
  stripSearchParams,
} from "@tanstack/react-router"
import { z } from "zod"

export const keywordSearch = z.object({
  q: z.string().catch(""),
  category: z
    .enum([
      "",
      "combat",
      "ailments",
      "defences",
      "items",
      "endgame",
      "monsters",
      "general",
    ])
    .catch(""),
  usedIn: z
    .enum([
      "",
      "gems",
      "uniques",
      "passives",
      "atlas",
      "bases",
      "augments",
      "modifiers",
    ])
    .catch(""),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
})

export const defaultKeywordSearch = keywordSearch.parse({})
export type KeywordSearch = z.infer<typeof keywordSearch>

export const Route = createFileRoute("/keywords")({
  validateSearch: (search) => keywordSearch.parse(search),
  search: {
    middlewares: [
      stripSearchParams<typeof defaultKeywordSearch>(defaultKeywordSearch),
    ],
  },
  component: Outlet,
})
