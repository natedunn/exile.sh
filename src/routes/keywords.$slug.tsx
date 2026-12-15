import { createFileRoute, Link, notFound } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { ArrowLeft } from "lucide-react"
import { cn } from "cn"
import { dataReleaseKey, fetchDataAsset } from "../../shared/data-assets"
import {
  buildKeywordDirectory,
  findKeywordConnections,
} from "../../shared/keywords"
import type { TreeNodeSource } from "../../shared/keywords"
import { DEFAULT_TREE_VERSION } from "../../shared/tree-versions"
import { keywordIndex, loadGemKeywords } from "../lib/gem-keywords"
import { getKeywordMeta } from "../lib/keyword-meta"
import { pageShareImage } from "../lib/page-share"
import { shareMeta } from "../lib/share-meta"
import { useGemCatalogue } from "../lib/use-gem-catalogue"
import { useItemModifiers, useItemRegistry } from "../lib/use-item-registry"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { EmptyState } from "../components/ui/empty-state"
import { Note } from "../components/ui/note"
import { textLink } from "../components/ui/link-styles"
import {
  PageHeading,
  PageHeadingCopy,
  PageTitle,
  PageMeta,
} from "../components/ui/page-heading"
import { GemSection, GemSectionTitle } from "../components/gem-section"
import { defaultGemSearch } from "./gems"
import {
  GemKeywordProvider,
  GemKeywordText,
} from "../components/gem-keyword-text"

async function loadPassiveTreeNodes(): Promise<TreeNodeSource[]> {
  const res = await fetchDataAsset(
    `/pob-trees/v4/${DEFAULT_TREE_VERSION}.json`
  )
  if (!res.ok) return []
  const data = (await res.json()) as {
    nodes?: TreeNodeSource[] | Record<string, TreeNodeSource>
  }
  if (!data.nodes) return []
  return Array.isArray(data.nodes) ? data.nodes : Object.values(data.nodes)
}

async function loadAtlasTreeNodes(): Promise<TreeNodeSource[]> {
  const res = await fetchDataAsset("/atlas-trees/v2/tree.json")
  if (!res.ok) return []
  const data = (await res.json()) as { nodes?: TreeNodeSource[] }
  return data.nodes ?? []
}

export const Route = createFileRoute("/keywords/$slug")({
  loader: async ({ params }) => {
    const meta = await getKeywordMeta({
      data: { slug: params.slug, releaseId: dataReleaseKey },
    })
    if (!meta) throw notFound()
    return meta
  },
  head: ({ loaderData }) =>
    loaderData
      ? shareMeta({
          title: loaderData.term,
          description: loaderData.description,
          path: `/keywords/${loaderData.slug}`,
          image: pageShareImage("default"),
        })
      : {},
  notFoundComponent: () => (
    <EmptyState>
      <h1 className="font-display text-2xl">Keyword not found</h1>
      <p>This keyword is not in the current reference snapshot.</p>
      <Link
        to="/keywords"
        search={{ q: "", page: 1 }}
        className={cn(
          textLink,
          "inline-flex items-center gap-1.5 [&_svg]:size-4"
        )}
      >
        Browse keywords
      </Link>
    </EmptyState>
  ),
  component: KeywordDetailPage,
})

function KeywordDetailPage() {
  const { slug } = Route.useParams()
  const meta = Route.useLoaderData()

  const keywordsQuery = useQuery({
    queryKey: [dataReleaseKey, "gem-keywords", "repoe"],
    queryFn: loadGemKeywords,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })
  const gemsQuery = useGemCatalogue(true)
  const itemsQuery = useItemRegistry(true)
  const modifiersQuery = useItemModifiers(true)
  const passiveTreeQuery = useQuery({
    queryKey: [dataReleaseKey, "keyword-passive-nodes", DEFAULT_TREE_VERSION],
    queryFn: loadPassiveTreeNodes,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })
  const atlasTreeQuery = useQuery({
    queryKey: [dataReleaseKey, "keyword-atlas-nodes"],
    queryFn: loadAtlasTreeNodes,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })

  const { directory, index, entry } = useMemo(() => {
    if (!keywordsQuery.data) return { directory: null, index: null, entry: null }
    const idx = keywordIndex(keywordsQuery.data)
    const dir = buildKeywordDirectory(keywordsQuery.data, idx)
    return {
      directory: dir,
      index: idx,
      entry: dir.bySlug.get(slug) ?? null,
    }
  }, [keywordsQuery.data, slug])

  const connections = useMemo(() => {
    if (!entry) return null
    return findKeywordConnections(entry, directory, index, {
      gems: gemsQuery.data,
      items: itemsQuery.data,
      modifiers: modifiersQuery.data,
      passiveNodes: passiveTreeQuery.data,
      atlasNodes: atlasTreeQuery.data,
    })
  }, [
    entry,
    directory,
    index,
    gemsQuery.data,
    itemsQuery.data,
    modifiersQuery.data,
    passiveTreeQuery.data,
    atlasTreeQuery.data,
  ])

  const totalConnections = connections
    ? connections.gems.length +
      connections.uniques.length +
      connections.bases.length +
      connections.passives.length +
      connections.atlasNodes.length +
      connections.modifiers.length +
      connections.augments.length
    : 0

  const loadingSources =
    gemsQuery.isPending ||
    itemsQuery.isPending ||
    modifiersQuery.isPending ||
    passiveTreeQuery.isPending ||
    atlasTreeQuery.isPending

  return (
    <GemKeywordProvider>
      <div className="min-w-0">
        <PageHeading>
          <PageHeadingCopy>
            <Link
              to="/keywords"
              search={{ q: "", page: 1 }}
              className={cn(
                textLink,
                "mb-2 inline-flex items-center gap-1.5 text-xs [&_svg]:size-3.5"
              )}
            >
              <ArrowLeft />
              Keywords
            </Link>
            <PageTitle>{entry?.term ?? meta.term}</PageTitle>
            <PageMeta>
              {connections
                ? `${totalConnections.toLocaleString()} connected ${totalConnections === 1 ? "entry" : "entries"}${loadingSources ? " (loading more…)" : ""}`
                : "Official game keyword"}
            </PageMeta>
          </PageHeadingCopy>
        </PageHeading>

        {keywordsQuery.isError ? (
          <Note className="mt-6" role="alert">
            Keyword details could not be loaded.{" "}
            <Button
              variant="link"
              size="bare"
              onClick={() => void keywordsQuery.refetch()}
            >
              Try again
            </Button>
          </Note>
        ) : (
          <div className="-mx-[var(--shell-gutter)] min-w-0 border-b border-rule-strong">
            <GemSection aria-labelledby="keyword-definition-title">
              <GemSectionTitle id="keyword-definition-title">
                Definition
              </GemSectionTitle>
              <p className="mt-4 max-w-prose px-[var(--shell-gutter)] text-base leading-relaxed whitespace-pre-line text-ink">
                <GemKeywordText
                  text={entry?.plainDefinition ?? meta.description}
                />
              </p>
            </GemSection>

            {connections && connections.relatedKeywords.length > 0 && (
              <GemSection aria-labelledby="keyword-related-title">
                <GemSectionTitle id="keyword-related-title">
                  Related keywords ({connections.relatedKeywords.length})
                </GemSectionTitle>
                <div className="mt-4 flex flex-wrap gap-2 px-[var(--shell-gutter)]">
                  {connections.relatedKeywords.map(({ entry: related }) => (
                    <Link
                      key={related.slug}
                      to="/keywords/$slug"
                      params={{ slug: related.slug }}
                      search={{ q: "", page: 1 }}
                      className="rounded border border-rule-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors duration-120 hover:border-brand hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {related.term}
                    </Link>
                  ))}
                </div>
              </GemSection>
            )}

            {connections && connections.gems.length > 0 && (
              <GemSection aria-labelledby="keyword-gems-title">
                <GemSectionTitle id="keyword-gems-title">
                  Gems ({connections.gems.length})
                </GemSectionTitle>
                <ul className="mt-4 divide-y divide-rule border-t border-rule">
                  {connections.gems.map(({ gem, slug: gemRouteSlug, matchedLines }) => (
                    <li key={gem.skillId}>
                      <Link
                        to="/gems/$gem"
                        params={{ gem: gemRouteSlug }}
                        search={{
                          ...defaultGemSearch,
                          gemLevel: undefined,
                          gemQuality: undefined,
                          advancedQuality: undefined,
                        }}
                        className="flex flex-col gap-1 px-[var(--shell-gutter)] py-3 transition-colors duration-120 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-ink">
                            {gem.name}
                          </span>
                          <Badge variant="outline">
                            {gem.support ? "Support" : "Skill"}
                          </Badge>
                        </div>
                        {matchedLines[0] && (
                          <p className="text-xs leading-relaxed text-ink-muted">
                            {matchedLines[0]}
                          </p>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </GemSection>
            )}

            {connections && connections.uniques.length > 0 && (
              <GemSection aria-labelledby="keyword-uniques-title">
                <GemSectionTitle id="keyword-uniques-title">
                  Uniques ({connections.uniques.length})
                </GemSectionTitle>
                <ul className="mt-4 divide-y divide-rule border-t border-rule">
                  {connections.uniques.map(({ item, matchedLines }) => (
                    <li key={item.slug}>
                      <Link
                        to="/items/$item"
                        params={{ item: item.slug }}
                        search={{
                          q: "",
                          kind: "unique",
                          itemClass: "",
                          page: 1,
                        }}
                        className="flex flex-col gap-1 px-[var(--shell-gutter)] py-3 transition-colors duration-120 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-item-unique">
                            {item.name}
                          </span>
                          <span className="text-xs text-ink-muted">
                            {item.baseName}
                          </span>
                          {item.provisional && (
                            <Badge variant="outline">Early 1.0</Badge>
                          )}
                        </div>
                        <ul className="space-y-0.5 text-xs text-ink-soft">
                          {matchedLines.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </Link>
                    </li>
                  ))}
                </ul>
              </GemSection>
            )}

            {connections && connections.passives.length > 0 && (
              <GemSection aria-labelledby="keyword-passives-title">
                <GemSectionTitle id="keyword-passives-title">
                  Passive &amp; Ascendancy nodes ({connections.passives.length})
                </GemSectionTitle>
                <ul className="mt-4 divide-y divide-rule border-t border-rule">
                  {connections.passives.map((node) => (
                    <li key={node.id}>
                      {node.ascendancy ? (
                        <Link
                          to="/trees/ascendancies"
                          search={{ ascendancy: node.ascendancy }}
                          className="flex flex-col gap-1 px-[var(--shell-gutter)] py-3 transition-colors duration-120 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-ink">
                              {node.name}
                            </span>
                            <Badge variant="outline">{node.ascendancy}</Badge>
                          </div>
                          <ul className="space-y-0.5 text-xs text-ink-soft">
                            {node.matchedLines.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        </Link>
                      ) : (
                        <Link
                          to="/trees/passive"
                          className="flex flex-col gap-1 px-[var(--shell-gutter)] py-3 transition-colors duration-120 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-ink">
                              {node.name}
                            </span>
                            {node.keystone ? (
                              <Badge variant="outline">Keystone</Badge>
                            ) : node.notable ? (
                              <Badge variant="outline">Notable</Badge>
                            ) : null}
                          </div>
                          <ul className="space-y-0.5 text-xs text-ink-soft">
                            {node.matchedLines.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </GemSection>
            )}

            {connections && connections.atlasNodes.length > 0 && (
              <GemSection aria-labelledby="keyword-atlas-title">
                <GemSectionTitle id="keyword-atlas-title">
                  Atlas nodes ({connections.atlasNodes.length})
                </GemSectionTitle>
                <ul className="mt-4 divide-y divide-rule border-t border-rule">
                  {connections.atlasNodes.map((node) => (
                    <li key={node.id}>
                      <Link
                        to="/trees/atlas"
                        className="flex flex-col gap-1 px-[var(--shell-gutter)] py-3 transition-colors duration-120 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-ink">
                            {node.name}
                          </span>
                          {node.subtree && (
                            <Badge variant="outline">{node.subtree}</Badge>
                          )}
                        </div>
                        <ul className="space-y-0.5 text-xs text-ink-soft">
                          {node.matchedLines.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </Link>
                    </li>
                  ))}
                </ul>
              </GemSection>
            )}

            {connections && connections.bases.length > 0 && (
              <GemSection aria-labelledby="keyword-bases-title">
                <GemSectionTitle id="keyword-bases-title">
                  Base items ({connections.bases.length})
                </GemSectionTitle>
                <ul className="mt-4 divide-y divide-rule border-t border-rule">
                  {connections.bases.map(({ item, matchedLines }) => (
                    <li key={item.slug}>
                      <Link
                        to="/items/$item"
                        params={{ item: item.slug }}
                        search={{
                          q: "",
                          kind: "base",
                          itemClass: "",
                          page: 1,
                        }}
                        className="flex flex-col gap-1 px-[var(--shell-gutter)] py-3 transition-colors duration-120 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-ink">
                            {item.name}
                          </span>
                          <span className="text-xs text-ink-muted">
                            {item.itemClass}
                          </span>
                        </div>
                        <ul className="space-y-0.5 text-xs text-ink-soft">
                          {matchedLines.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </Link>
                    </li>
                  ))}
                </ul>
              </GemSection>
            )}

            {connections && connections.modifiers.length > 0 && (
              <GemSection aria-labelledby="keyword-modifiers-title">
                <GemSectionTitle id="keyword-modifiers-title">
                  Item modifiers ({connections.modifiers.length})
                </GemSectionTitle>
                <ul className="mt-4 divide-y divide-rule border-t border-rule">
                  {connections.modifiers.map((mod) => (
                    <li
                      key={mod.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-[var(--shell-gutter)] py-2.5"
                    >
                      <span className="text-sm text-ink">{mod.text}</span>
                      <span className="flex items-center gap-1.5">
                        <Badge variant="outline">{mod.affix}</Badge>
                        {mod.domain === "assassin_coin" && (
                          <Badge variant="outline">Coin</Badge>
                        )}
                        {mod.source !== "normal" && (
                          <Badge variant="outline">{mod.source}</Badge>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </GemSection>
            )}

            {connections && connections.augments.length > 0 && (
              <GemSection aria-labelledby="keyword-augments-title">
                <GemSectionTitle id="keyword-augments-title">
                  Augments ({connections.augments.length})
                </GemSectionTitle>
                <ul className="mt-4 divide-y divide-rule border-t border-rule">
                  {connections.augments.map(({ augment, matchedLines }) => (
                    <li
                      key={augment.id}
                      className="flex flex-col gap-1 px-[var(--shell-gutter)] py-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-ink">
                          {augment.name}
                        </span>
                        <Badge variant="outline">{augment.type}</Badge>
                      </div>
                      <ul className="space-y-0.5 text-xs text-ink-soft">
                        {matchedLines.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </GemSection>
            )}

            {connections && !loadingSources && totalConnections === 0 && (
              <div className="px-[var(--shell-gutter)] py-8">
                <p className="text-sm text-ink-muted">
                  No gems, items, modifiers, or passive nodes in the current
                  snapshot directly reference this keyword.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </GemKeywordProvider>
  )
}
