import { keywordIndex, loadGemKeywords } from "../lib/gem-keywords"
import type { Keyword, KeywordIndex } from "../lib/gem-keywords"
import { dataReleaseKey } from "../../shared/data-assets"
import { buildKeywordDirectory } from "../../shared/keywords"
import type { KeywordDirectory } from "../../shared/keywords"
import { Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight } from "lucide-react"
import { createContext, useContext, useMemo } from "react"
import type { ReactNode } from "react"
import { Popover, PopoverTitle, PopoverTrigger } from "./ui/popover"
import { InspectionTooltipContent } from "./tooltip-pins"
import { useInspectionTooltip } from "./use-inspection-tooltip"
import { defaultKeywordSearch } from "../routes/keywords"

const KeywordContext = createContext<{
  index: KeywordIndex
  directory: KeywordDirectory
} | null>(null)

function plainDefinition(definition: string) {
  return definition
    .replace(
      /\[([^|\]]+)(?:\|([^\]]+))?\]/g,
      (_, id: string, label?: string) => label || id
    )
    .replace(/\r\n/g, "\n")
}

function GemKeyword({
  label,
  keyword,
  slug,
}: {
  label: string
  keyword: Keyword
  slug?: string
}) {
  const inspection = useInspectionTooltip({ nested: true })
  return (
    <Popover {...inspection.popoverProps}>
      <PopoverTrigger
        {...inspection.triggerProps}
        render={<span />}
        nativeButton={false}
        data-slot="gem-keyword"
        aria-label={`${label}. Show keyword details`}
        className="inline cursor-pointer border-0 bg-transparent p-0 text-inherit underline decoration-current decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {label}
      </PopoverTrigger>
      <InspectionTooltipContent
        {...inspection.contentProps}
        data-tooltip-kind="keyword"
        pinningEnabled={false}
        pinLabel={keyword.term}
        side="top"
        align="start"
        sideOffset={14}
        collisionPadding={12}
        collisionAvoidance={{ side: "flip", align: "shift" }}
      >
        <PopoverTitle>{keyword.term}</PopoverTitle>
        <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ink">
          {plainDefinition(keyword.definition)}
        </p>
        {slug && (
          <div className="mt-3 border-t border-rule pt-2.5">
            <Link
              to="/keywords/$slug"
              params={{ slug }}
              search={defaultKeywordSearch}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&_svg]:size-3.5"
            >
              View connected gems, items &amp; passives
              <ArrowRight />
            </Link>
          </div>
        )}
      </InspectionTooltipContent>
    </Popover>
  )
}

export function GemKeywordProvider({ children }: { children: ReactNode }) {
  const { data } = useQuery({
    queryKey: [dataReleaseKey, "gem-keywords", "repoe"],
    queryFn: loadGemKeywords,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })
  const value = useMemo(() => {
    if (!data) return null
    const index = keywordIndex(data)
    const directory = buildKeywordDirectory(data, index)
    return { index, directory }
  }, [data])
  return (
    <KeywordContext.Provider value={value}>{children}</KeywordContext.Provider>
  )
}

export function GemKeywordText({
  text,
  sourceSkillId,
  excludeKey,
}: {
  text: string
  sourceSkillId?: string
  /** Keyword key to render bold instead of hoverable (e.g. on its own page). */
  excludeKey?: string
}) {
  const ctx = useContext(KeywordContext)
  if (!ctx) return text
  const { index, directory } = ctx
  const source = sourceSkillId && index.descriptions[sourceSkillId]
  if (sourceSkillId && (!source || plainDefinition(source) !== text))
    return text
  const parts = source
    ? source.split(/(\[[^\]]+\])/g)
    : text.split(index.pattern)
  return parts.map((part, partIndex) => {
    const sourceLink = source && /^\[([^|\]]+)(?:\|([^\]]+))?\]$/.exec(part)
    const label = sourceLink ? sourceLink[2] || sourceLink[1] : part
    const key = source ? sourceLink?.[1] : index.aliases.get(part.toLowerCase())
    const keyword = key ? index.definitions[key] : undefined
    if (!keyword?.definition) return label
    if (excludeKey && key === excludeKey) {
      return (
        <strong key={partIndex} className="font-semibold text-ink">
          {label}
        </strong>
      )
    }
    const slug = key ? directory.byKey.get(key)?.slug : undefined
    return (
      <GemKeyword key={partIndex} label={label} keyword={keyword} slug={slug} />
    )
  })
}
