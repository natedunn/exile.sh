import { createFileRoute, Link, notFound } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { Sparkles } from "lucide-react"
import { cn } from "cn"
import {
  dataAssetUrl,
  dataReleaseKey,
  fetchDataAsset,
} from "../../shared/data-assets"
import {
  buildKeywordDirectory,
  findKeywordConnections,
} from "../../shared/keywords"
import type { TreeNodeSource } from "../../shared/keywords"
import { itemBySlug } from "../../shared/item-registry"
import affinityData from "../../shared/affinity-modifiers.json"
import { DEFAULT_TREE_VERSION } from "../../shared/tree-versions"
import { keywordIndex, loadGemKeywords } from "../lib/gem-keywords"
import { getKeywordMeta } from "../lib/keyword-meta"
import { pageShareImage } from "../lib/page-share"
import { shareMeta } from "../lib/share-meta"
import { useGemCatalogue } from "../lib/use-gem-catalogue"
import { useItemModifiers, useItemRegistry } from "../lib/use-item-registry"
import { useGemBookmarks, useItemBookmarks } from "../lib/use-saved-list"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { EmptyState } from "../components/ui/empty-state"
import { Note } from "../components/ui/note"
import { textLink } from "../components/ui/link-styles"
import {
  PageBack,
  PageHeading,
  PageHeadingCopy,
  PageTitle,
  PageMeta,
} from "../components/ui/page-heading"
import {
  PageColumns,
  PageContents,
  PageMain,
  PageSidebar,
} from "../components/ui/page-layout"
import {
  Section,
  SectionCount,
  SectionHeader,
  SectionTitle,
} from "../components/ui/section"
import {
  DescriptionBox,
  DescriptionBoxText,
} from "../components/ui/description-box"
import { GemResult } from "../components/gem-result"
import { ItemResult } from "../components/item-result"
import { TooltipPinScope } from "../components/tooltip-pins"
import { framedCell, framedGrid } from "../components/result-grid"
import {
  GemKeywordProvider,
  GemKeywordText,
} from "../components/gem-keyword-text"
import { defaultGemSearch } from "./gems"
import { defaultKeywordSearch } from "./keywords"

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

async function loadArtMap(path: string): Promise<Record<string, string>> {
  const res = await fetchDataAsset(path)
  if (!res.ok) return {}
  return (await res.json()) as Record<string, string>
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
        search={defaultKeywordSearch}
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

function NodeIcon({
  src,
  emphasized,
}: {
  src?: string
  emphasized?: boolean
}) {
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border bg-paper-deep text-ink-muted [&_img]:size-full [&_img]:object-cover",
        emphasized ? "border-brand/60" : "border-rule-strong"
      )}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <Sparkles className="size-4" aria-hidden="true" />
      )}
    </span>
  )
}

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
  const passiveArtQuery = useQuery({
    queryKey: [dataReleaseKey, "keyword-passive-art", DEFAULT_TREE_VERSION],
    queryFn: () => loadArtMap(`/pob-trees/art-v2/${DEFAULT_TREE_VERSION}.json`),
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
  const atlasArtQuery = useQuery({
    queryKey: [dataReleaseKey, "keyword-atlas-art"],
    queryFn: () => loadArtMap("/atlas-trees/v2/art.json"),
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })

  const { favorites: gemFavorites, toggleFavorite: toggleGemFavorite } =
    useGemBookmarks()
  const { favorites: itemFavorites, toggleFavorite: toggleItemFavorite } =
    useItemBookmarks()
  const gemFavoriteSet = useMemo(() => new Set(gemFavorites), [gemFavorites])
  const itemFavoriteSet = useMemo(() => new Set(itemFavorites), [itemFavorites])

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

  const isAffinityModifier = (entry?.key ?? meta.key) === "AffinityModifier"
  const affinityTiers = useMemo(() => {
    if (!isAffinityModifier) return []
    const tiers = [
      { id: "affinity-lesser", tier: "lesser", label: "Lesser Affinities" },
      {
        id: "affinity-moderate",
        tier: "moderate",
        label: "Moderate Affinities",
      },
      { id: "affinity-greater", tier: "greater", label: "Greater Affinities" },
    ] as const
    return tiers
      .map((group) => ({
        ...group,
        items: affinityData.modifiers.filter((mod) => mod.tier === group.tier),
      }))
      .filter((group) => group.items.length > 0)
  }, [isAffinityModifier])
  const affinityCount = isAffinityModifier ? affinityData.modifiers.length : 0

  const totalConnections =
    (connections
      ? connections.gems.length +
        connections.uniques.length +
        connections.bases.length +
        connections.passives.length +
        connections.atlasNodes.length +
        connections.modifiers.length +
        connections.augments.length
      : 0) + affinityCount

  const loadingSources =
    gemsQuery.isPending ||
    itemsQuery.isPending ||
    modifiersQuery.isPending ||
    passiveTreeQuery.isPending ||
    atlasTreeQuery.isPending

  const summaryParts = [
    ...(affinityCount > 0 ? [`${affinityCount} affinities`] : []),
    ...(connections
      ? [
          connections.gems.length > 0 &&
            `${connections.gems.length} ${connections.gems.length === 1 ? "gem" : "gems"}`,
          connections.uniques.length > 0 &&
            `${connections.uniques.length} ${connections.uniques.length === 1 ? "unique" : "uniques"}`,
          connections.passives.length > 0 &&
            `${connections.passives.length} ${connections.passives.length === 1 ? "passive" : "passives"}`,
          connections.atlasNodes.length > 0 &&
            `${connections.atlasNodes.length} atlas`,
          connections.modifiers.length > 0 &&
            `${connections.modifiers.length} ${connections.modifiers.length === 1 ? "modifier" : "modifiers"}`,
          connections.augments.length > 0 &&
            `${connections.augments.length} ${connections.augments.length === 1 ? "augment" : "augments"}`,
        ].filter((part): part is string => Boolean(part))
      : []),
  ]

  const contentSections = [
    { id: "keyword-definition", label: "Definition" },
    ...affinityTiers.map((group) => ({
      id: group.id,
      label: `${group.label} (${group.items.length})`,
    })),
    ...(connections && connections.gems.length > 0
      ? [{ id: "keyword-gems", label: `Gems (${connections.gems.length})` }]
      : []),
    ...(connections && connections.uniques.length > 0
      ? [
          {
            id: "keyword-uniques",
            label: `Uniques (${connections.uniques.length})`,
          },
        ]
      : []),
    ...(connections && connections.passives.length > 0
      ? [
          {
            id: "keyword-passives",
            label: `Passives (${connections.passives.length})`,
          },
        ]
      : []),
    ...(connections && connections.atlasNodes.length > 0
      ? [
          {
            id: "keyword-atlas",
            label: `Atlas (${connections.atlasNodes.length})`,
          },
        ]
      : []),
    ...(connections && connections.bases.length > 0
      ? [
          {
            id: "keyword-bases",
            label: `Base items (${connections.bases.length})`,
          },
        ]
      : []),
    ...(connections && connections.augments.length > 0
      ? [
          {
            id: "keyword-augments",
            label: `Augments (${connections.augments.length})`,
          },
        ]
      : []),
    ...(connections && connections.modifiers.length > 0
      ? [
          {
            id: "keyword-modifiers",
            label: `Modifiers (${connections.modifiers.length})`,
          },
        ]
      : []),
  ]

  return (
    <GemKeywordProvider>
      <TooltipPinScope resetKey={`keyword:${slug}`}>
        <div className="flex min-w-0 flex-1 flex-col">
          <PageHeading>
            <PageHeadingCopy className="max-w-3xl">
              <PageTitle>{entry?.term ?? meta.term}</PageTitle>
              <PageMeta>
                <span>
                  <strong>
                    {totalConnections.toLocaleString()}{" "}
                    {totalConnections === 1 ? "connection" : "connections"}
                  </strong>
                </span>
                {summaryParts.map((part) => (
                  <span key={part}>{part}</span>
                ))}
                {loadingSources && <span>Loading…</span>}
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
            <PageColumns layout="sidebar">
              <PageSidebar>
                <PageBack
                  placement="sidebar"
                  to="/keywords"
                  search={defaultKeywordSearch}
                >
                  All keywords
                </PageBack>
                <PageContents items={contentSections} />
              </PageSidebar>
              <PageMain>
                <Section
                  id="keyword-definition"
                  aria-labelledby="keyword-definition-title"
                >
                  <SectionHeader>
                    <SectionTitle id="keyword-definition-title">
                      Definition
                    </SectionTitle>
                  </SectionHeader>
                  <DescriptionBox>
                    <DescriptionBoxText>
                      <GemKeywordText
                        text={entry?.plainDefinition ?? meta.description}
                        excludeKey={entry?.key ?? meta.key}
                      />
                    </DescriptionBoxText>
                    {connections && connections.relatedKeywords.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule pt-4">
                        <span className="mono-label mr-1 text-ink-muted">
                          Related
                        </span>
                        {connections.relatedKeywords.map(
                          ({ entry: related }) => (
                            <Link
                              key={related.slug}
                              to="/keywords/$slug"
                              params={{ slug: related.slug }}
                              search={defaultKeywordSearch}
                              className="rounded border border-rule-strong bg-paper-deep px-2.5 py-1 text-xs font-medium text-ink transition-colors duration-120 hover:border-brand hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                            >
                              {related.term}
                            </Link>
                          )
                        )}
                      </div>
                    )}
                  </DescriptionBox>
                </Section>

                {affinityTiers.map((group) => (
                  <Section
                    key={group.id}
                    id={group.id}
                    aria-labelledby={`${group.id}-title`}
                  >
                    <SectionHeader>
                      <SectionTitle id={`${group.id}-title`}>
                        {group.label}
                        <SectionCount>{group.items.length}</SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {group.items.map((mod) => (
                        <li
                          key={mod.name}
                          className={cn(
                            framedCell,
                            "flex min-w-0 flex-col gap-2.5 px-4 py-3.5"
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium text-ink">
                              {mod.name}
                            </span>
                            {mod.tag && (
                              <Badge variant="outline">{mod.tag}</Badge>
                            )}
                          </div>
                          <ol className="space-y-1 text-xs leading-relaxed text-ink-muted">
                            {mod.bonuses.map((bonus) => (
                              <li
                                key={bonus.threshold}
                                className="flex items-baseline gap-2"
                              >
                                <span className="w-4 shrink-0 font-mono text-ink-faint">
                                  {bonus.threshold}:
                                </span>
                                <span className="min-w-0 flex-1 text-ink">
                                  <GemKeywordText
                                    text={bonus.text}
                                    excludeKey="AffinityModifier"
                                  />
                                </span>
                              </li>
                            ))}
                          </ol>
                        </li>
                      ))}
                    </ul>
                  </Section>
                ))}

                {connections && connections.gems.length > 0 && (
                  <Section id="keyword-gems" aria-labelledby="keyword-gems-title">
                    <SectionHeader>
                      <SectionTitle id="keyword-gems-title">
                        Gems
                        <SectionCount>{connections.gems.length}</SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {connections.gems.map(({ gem, slug: gemRouteSlug }) => (
                        <GemResult
                          key={gem.skillId}
                          reference={gem}
                          slug={gemRouteSlug}
                          level="1"
                          quality="0"
                          search={defaultGemSearch}
                          bookmarked={gemFavoriteSet.has(gemRouteSlug)}
                          onBookmarkedChange={() =>
                            toggleGemFavorite(gemRouteSlug)
                          }
                          className={framedCell}
                        />
                      ))}
                    </ul>
                  </Section>
                )}

                {connections && connections.uniques.length > 0 && (
                  <Section
                    id="keyword-uniques"
                    aria-labelledby="keyword-uniques-title"
                  >
                    <SectionHeader>
                      <SectionTitle id="keyword-uniques-title">
                        Uniques
                        <SectionCount>
                          {connections.uniques.length}
                        </SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {connections.uniques.map(({ item }) => (
                        <ItemResult
                          key={item.slug}
                          item={item}
                          base={
                            item.baseSlug && itemsQuery.data
                              ? itemBySlug(itemsQuery.data, item.baseSlug)
                              : undefined
                          }
                          search={{
                            q: "",
                            kind: "unique",
                            itemClass: "",
                            page: 1,
                          }}
                          bookmarked={itemFavoriteSet.has(item.slug)}
                          onBookmarkedChange={() =>
                            toggleItemFavorite(item.slug)
                          }
                          className={framedCell}
                        />
                      ))}
                    </ul>
                  </Section>
                )}

                {connections && connections.passives.length > 0 && (
                  <Section
                    id="keyword-passives"
                    aria-labelledby="keyword-passives-title"
                  >
                    <SectionHeader>
                      <SectionTitle id="keyword-passives-title">
                        Passive &amp; Ascendancy nodes
                        <SectionCount>
                          {connections.passives.length}
                        </SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {connections.passives.map((node) => {
                        const artPath = node.icon
                          ? passiveArtQuery.data?.[node.icon]
                          : undefined
                        const artUrl = artPath
                          ? dataAssetUrl(artPath)
                          : undefined
                        const cardContent = (
                          <>
                            <NodeIcon
                              src={artUrl}
                              emphasized={
                                node.keystone ||
                                node.notable ||
                                Boolean(node.ascendancy)
                              }
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium text-ink">
                                  {node.name}
                                </span>
                                {node.ascendancy ? (
                                  <Badge variant="outline">
                                    {node.ascendancy}
                                  </Badge>
                                ) : node.keystone ? (
                                  <Badge variant="outline">Keystone</Badge>
                                ) : node.notable ? (
                                  <Badge variant="outline">Notable</Badge>
                                ) : null}
                              </div>
                              <ul className="mt-1 space-y-0.5 text-xs leading-relaxed text-ink-muted">
                                {node.matchedLines.map((line, i) => (
                                  <li key={i}>{line}</li>
                                ))}
                              </ul>
                            </div>
                          </>
                        )
                        return (
                          <li
                            key={node.id}
                            className={cn(
                              framedCell,
                              "flex min-w-0 items-stretch transition-colors duration-120 hover:bg-hover"
                            )}
                          >
                            {node.ascendancy ? (
                              <Link
                                to="/trees/ascendancies"
                                search={{
                                  ascendancy: node.ascendancy,
                                  node: node.id,
                                }}
                                className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                              >
                                {cardContent}
                              </Link>
                            ) : (
                              <Link
                                to="/trees/passive"
                                search={{ node: node.id }}
                                className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                              >
                                {cardContent}
                              </Link>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </Section>
                )}

                {connections && connections.atlasNodes.length > 0 && (
                  <Section
                    id="keyword-atlas"
                    aria-labelledby="keyword-atlas-title"
                  >
                    <SectionHeader>
                      <SectionTitle id="keyword-atlas-title">
                        Atlas nodes
                        <SectionCount>
                          {connections.atlasNodes.length}
                        </SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {connections.atlasNodes.map((node) => {
                        const artPath = node.icon
                          ? atlasArtQuery.data?.[node.icon]
                          : undefined
                        const artUrl = artPath
                          ? dataAssetUrl(artPath)
                          : undefined
                        return (
                          <li
                            key={node.id}
                            className={cn(
                              framedCell,
                              "flex min-w-0 items-stretch transition-colors duration-120 hover:bg-hover"
                            )}
                          >
                            <Link
                              to="/trees/atlas"
                              search={{ node: node.id }}
                              className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                            >
                              <NodeIcon
                                src={artUrl}
                                emphasized={node.keystone || node.notable}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-medium text-ink">
                                    {node.name}
                                  </span>
                                  {node.subtree && (
                                    <Badge variant="outline">
                                      {node.subtree}
                                    </Badge>
                                  )}
                                </div>
                                <ul className="mt-1 space-y-0.5 text-xs leading-relaxed text-ink-muted">
                                  {node.matchedLines.map((line, i) => (
                                    <li key={i}>{line}</li>
                                  ))}
                                </ul>
                              </div>
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </Section>
                )}

                {connections && connections.bases.length > 0 && (
                  <Section
                    id="keyword-bases"
                    aria-labelledby="keyword-bases-title"
                  >
                    <SectionHeader>
                      <SectionTitle id="keyword-bases-title">
                        Base items
                        <SectionCount>{connections.bases.length}</SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {connections.bases.map(({ item }) => (
                        <ItemResult
                          key={item.slug}
                          item={item}
                          search={{
                            q: "",
                            kind: "base",
                            itemClass: "",
                            page: 1,
                          }}
                          bookmarked={itemFavoriteSet.has(item.slug)}
                          onBookmarkedChange={() =>
                            toggleItemFavorite(item.slug)
                          }
                          className={framedCell}
                        />
                      ))}
                    </ul>
                  </Section>
                )}

                {connections && connections.augments.length > 0 && (
                  <Section
                    id="keyword-augments"
                    aria-labelledby="keyword-augments-title"
                  >
                    <SectionHeader>
                      <SectionTitle id="keyword-augments-title">
                        Augments
                        <SectionCount>
                          {connections.augments.length}
                        </SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {connections.augments.map(({ augment, matchedLines }) => (
                        <li
                          key={augment.id}
                          className={cn(
                            framedCell,
                            "flex min-w-0 items-start gap-3 px-4 py-3.5"
                          )}
                        >
                          <NodeIcon src={augment.image || undefined} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-medium text-ink">
                                {augment.name}
                              </span>
                              <Badge variant="outline">{augment.type}</Badge>
                            </div>
                            <ul className="mt-1 space-y-0.5 text-xs leading-relaxed text-ink-muted">
                              {matchedLines.map((line, i) => (
                                <li key={i}>{line}</li>
                              ))}
                            </ul>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}

                {connections && connections.modifiers.length > 0 && (
                  <Section
                    id="keyword-modifiers"
                    aria-labelledby="keyword-modifiers-title"
                  >
                    <SectionHeader>
                      <SectionTitle id="keyword-modifiers-title">
                        Item modifiers
                        <SectionCount>
                          {connections.modifiers.length}
                        </SectionCount>
                      </SectionTitle>
                    </SectionHeader>
                    <ul className={framedGrid}>
                      {connections.modifiers.map((mod) => (
                        <li
                          key={mod.id}
                          className={cn(
                            framedCell,
                            "flex min-w-0 flex-col justify-between gap-2 px-4 py-3.5"
                          )}
                        >
                          <span className="text-sm leading-snug text-ink">
                            {mod.text}
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5">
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
                  </Section>
                )}

                {connections && !loadingSources && totalConnections === 0 && (
                  <EmptyState frame="dashed" className="mt-8">
                    No gems, items, modifiers, or passive nodes in the current
                    snapshot directly reference this keyword.
                  </EmptyState>
                )}

                {isAffinityModifier && (
                  <p className="mt-10 border-t border-rule pt-6 text-xs leading-relaxed text-ink-muted">
                    PoE2 {affinityData.patch} Affinity modifiers temporarily
                    referenced from{" "}
                    <a
                      href={affinityData.source}
                      className="text-brand underline"
                    >
                      PoE2DB
                    </a>{" "}
                    until RePoE exports the Affinities table. Each numbered
                    bonus activates once you equip that many items with a
                    matching tag modifier.
                  </p>
                )}
              </PageMain>
            </PageColumns>
          )}
        </div>
      </TooltipPinScope>
    </GemKeywordProvider>
  )
}
