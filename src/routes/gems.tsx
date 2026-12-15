import {
  createFileRoute,
  Outlet,
  stripSearchParams,
} from "@tanstack/react-router"
import { z } from "zod"

export const gemSearch = z.object({
  q: z.string().catch(""),
  level: z.coerce.number().int().min(1).max(40).catch(1),
  quality: z.coerce.number().int().min(0).max(62).catch(0),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  /** A broad gem category. Spirit gems are also skills. */
  kind: z.enum(["all", "skill", "support", "spirit"]).catch("all"),
  /** Gem tags a result must all carry, comma separated: "Fire,Projectile". */
  tags: z.string().catch(""),
})

/** The tags in a gems search, in the order they were added. */
export const searchTags = (tags: string) => tags.split(",").filter(Boolean)

export const defaultGemSearch = gemSearch.parse({})
export type GemSearch = z.infer<typeof gemSearch>

export const Route = createFileRoute("/gems")({
  validateSearch: (search) => gemSearch.parse(search),
  search: {
    middlewares: [stripSearchParams<typeof defaultGemSearch>(defaultGemSearch)],
  },
  component: Outlet,
})
