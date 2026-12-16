import { fetchDataAsset, dataReleaseKey } from "../../shared/data-assets"
import { createContext, useContext } from "react"
import { useQueries } from "@tanstack/react-query"
import type { GemCatalogue, GemReference } from "../../shared/gems"
import { DEFAULT_TREE_VERSION, isTreeVersion } from "../../shared/tree-versions"
import { PopoverTitle } from "./ui/popover"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { gemSlug } from "../../shared/gem-slug"
import { defaultGemSearch } from "../routes/gems"
import { GemTooltipContent } from "./skill-gems"
import { PassiveNodeEffects } from "./passive-node-effects"
import { PassiveNodeImage } from "./passive-node-image"

const TreeVersion = createContext<string | undefined>(undefined)
export const ItemTreeVersionProvider = TreeVersion.Provider

export function allocatedNodeName(text: string) {
  return text
    .replace(/\{[^}]*\}/g, "")
    .match(/^Allocates\s+(.+)$/i)?.[1]
    .trim()
}

export type ItemNodeReference = {
  name: string
  stats: string[]
  options?: string[]
  image?: string
}

export function useItemNodeReference(names: string[]) {
  const requested = useContext(TreeVersion)
  const version = requested ?? DEFAULT_TREE_VERSION
  const unique = [...new Set(names.map((name) => name.toLowerCase()))]
  const queries = useQueries({
    queries: unique.map((name) => ({
      queryKey: [dataReleaseKey, "item-node-reference", "v1", version, name],
      enabled: isTreeVersion(version),
      staleTime: Infinity,
      retry: false,
      queryFn: async (): Promise<ItemNodeReference> => {
        const digest = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(name)
        )
        const key = Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, "0")
        )
          .join("")
          .slice(0, 24)
        const response = await fetchDataAsset(
          `/pob-trees/node-reference-v1/${version}/${key}.json`,
          { signal: AbortSignal.timeout(10_000) }
        )
        if (!response.ok) throw new Error("Node reference unavailable")
        return response.json()
      },
    })),
  })
  return (name: string) => queries[unique.indexOf(name.toLowerCase())]
}

export function GrantedSkillDetails({
  name,
  line,
  reference,
  page = reference?.gameId ? reference : undefined,
  catalogue,
}: {
  name: string
  line: string
  reference?: GemReference
  /** The published gem to link to; omitted when none exists. */
  page?: GemReference
  catalogue?: GemCatalogue
}) {
  const level =
    line
      .replace(/\{[^}]*\}/g, "")
      .match(/Grants Skill:\s*Level\s+(\d+)\s/i)?.[1] ?? ""
  return (
    <>
      <GemTooltipContent
        catalogue={catalogue}
        gem={{
          name,
          skillId: reference?.skillId,
          level,
          quality: "0",
          enabled: true,
          support: false,
        }}
      />
      {page && catalogue && (
        <div className="mt-3 border-t border-rule pt-2.5">
          <Link
            to="/gems/$gem"
            params={{ gem: gemSlug(catalogue, page) }}
            search={{
              ...defaultGemSearch,
              gemLevel: undefined,
              gemQuality: undefined,
              advancedQuality: undefined,
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&_svg]:size-3.5"
          >
            View skill page
            <ArrowRight />
          </Link>
        </div>
      )}
    </>
  )
}

export function AnointedNodeDetails({
  name,
  reference,
}: {
  name: string
  reference: ReturnType<ReturnType<typeof useItemNodeReference>> | undefined
}) {
  const node = reference?.data
  const image = node?.image
  return (
    <>
      <div className="flex items-center gap-3 not-last:mb-2 not-last:border-b not-last:border-rule-strong not-last:pb-3 [&>img]:h-12 [&>img]:basis-12 [&>img]:border [&>img]:border-rule [&>img]:bg-paper">
        <PassiveNodeImage src={image} width={48} height={48} />
        <div className="min-w-0 flex-1">
          <PopoverTitle>{name}</PopoverTitle>
          <p className="mt-1.25 font-mono text-label text-brand opacity-70">
            Allocated by anointment
          </p>
        </div>
      </div>
      {node ? (
        <PassiveNodeEffects node={node} />
      ) : (
        <p role="status">
          {reference?.isFetching
            ? "Loading passive details…"
            : "Passive details are unavailable for this tree version."}
        </p>
      )}
    </>
  )
}
