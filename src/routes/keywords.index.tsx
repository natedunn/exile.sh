import { cn } from "cn"
import { createFileRoute, Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useDeferredValue, useMemo } from "react"
import { dataReleaseKey, fetchDataAsset } from "../../shared/data-assets"
import {
  buildKeywordDirectory,
  buildKeywordSourceMembership,
  KEYWORD_CATEGORIES,
  KEYWORD_SOURCE_KINDS,
  searchKeywords,
} from "../../shared/keywords"
import type {
  KeywordCategory,
  KeywordSourceKind,
  TreeNodeSource,
} from "../../shared/keywords"
import { DEFAULT_TREE_VERSION } from "../../shared/tree-versions"
import { keywordIndex, loadGemKeywords } from "../lib/gem-keywords"
import { pageShareImage } from "../lib/page-share"
import { shareMeta } from "../lib/share-meta"
import { useGemCatalogue } from "../lib/use-gem-catalogue"
import { useItemModifiers, useItemRegistry } from "../lib/use-item-registry"
import { Button } from "../components/ui/button"
import { EmptyState } from "../components/ui/empty-state"
import { Note } from "../components/ui/note"
import {
  PageDescription,
  PageHeading,
  PageHeadingCopy,
  PageMeta,
  PageTitle,
} from "../components/ui/page-heading"
import {
  PageColumns,
  PageMain,
  PageSidebar,
  SidebarGroup,
  SidebarNav,
  sidebarItem,
} from "../components/ui/page-layout"
import {
  Section,
  SectionCount,
  SectionHeader,
  SectionTitle,
} from "../components/ui/section"
import { ReferenceSelect } from "../components/item-registry-controls"
import { ReferenceSearchField } from "../components/reference-search-field"
import { framedCell, framedGrid } from "../components/result-grid"
import { defaultKeywordSearch } from "./keywords"
import type { KeywordSearch } from "./keywords"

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

export const Route = createFileRoute("/keywords/")({
  head: () =>
    shareMeta({
      title: "Keywords",
      description:
        "Browse every Path of Exile 2 keyword and mechanic definition, cross-referenced with gems, uniques, item modifiers, passives, and Atlas nodes.",
      path: "/keywords",
      image: pageShareImage("default"),
    }),
  component: KeywordsIndexPage,
})

const PAGE_SIZE = 60

const categoryLabels = new Map<string, string>(
  KEYWORD_CATEGORIES.map(({ id, label }) => [id, label])
)
const sourceLabels = new Map<string, string>(
  KEYWORD_SOURCE_KINDS.map(({ id, label }) => [id, label])
)

function KeywordsIndexPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const query = useDeferredValue(search.q)
  const keywordsQuery = useQuery({
    queryKey: [dataReleaseKey, "gem-keywords", "repoe"],
    queryFn: loadGemKeywords,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })

  // Load cross-reference datasets lazily once keywords are ready so the
  // index renders immediately and "Used in" counts populate in the background.
  const ready = Boolean(keywordsQuery.data)
  const gemsQuery = useGemCatalogue(ready)
  const itemsQuery = useItemRegistry(ready)
  const modifiersQuery = useItemModifiers(ready)
  const passiveQuery = useQuery({
    queryKey: [dataReleaseKey, "keyword-passives", DEFAULT_TREE_VERSION],
    queryFn: loadPassiveTreeNodes,
    enabled: ready,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })
  const atlasQuery = useQuery({
    queryKey: [dataReleaseKey, "keyword-atlas"],
    queryFn: loadAtlasTreeNodes,
    enabled: ready,
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  })

  const patch = (value: Partial<KeywordSearch>) =>
    void navigate({
      search: (previous) => ({ ...previous, ...value }),
      replace: true,
      resetScroll: false,
    })

  const index = useMemo(
    () => (keywordsQuery.data ? keywordIndex(keywordsQuery.data) : null),
    [keywordsQuery.data]
  )

  const directory = useMemo(() => {
    if (!keywordsQuery.data || !index) return null
    return buildKeywordDirectory(keywordsQuery.data, index)
  }, [keywordsQuery.data, index])

  const membership = useMemo(() => {
    if (!index) return {}
    return buildKeywordSourceMembership(index, {
      gems: gemsQuery.data,
      items: itemsQuery.data,
      modifiers: modifiersQuery.data,
      passiveNodes: passiveQuery.data,
      atlasNodes: atlasQuery.data,
    })
  }, [
    index,
    gemsQuery.data,
    itemsQuery.data,
    modifiersQuery.data,
    passiveQuery.data,
    atlasQuery.data,
  ])

  // Category counts respect the active "Used in" filter; "Used in" counts
  // respect the active Category filter so sidebar numbers stay honest.
  const entriesInSource = useMemo(() => {
    if (!directory) return []
    if (!search.usedIn) return directory.entries
    const allowed = membership[search.usedIn]
    if (!allowed) return directory.entries
    return directory.entries.filter((entry) => allowed.has(entry.key))
  }, [directory, membership, search.usedIn])

  const categoryCounts = useMemo(() => {
    const counts = new Map<KeywordCategory, number>()
    for (const entry of entriesInSource) {
      counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1)
    }
    return counts
  }, [entriesInSource])

  const entriesInCategory = useMemo(() => {
    if (!directory) return []
    if (!search.category) return directory.entries
    return directory.entries.filter(
      (entry) => entry.category === search.category
    )
  }, [directory, search.category])

  const sourceCounts = useMemo(() => {
    const counts = new Map<KeywordSourceKind, number>()
    for (const { id } of KEYWORD_SOURCE_KINDS) {
      const set = membership[id]
      if (!set) continue
      let count = 0
      for (const entry of entriesInCategory) {
        if (set.has(entry.key)) count++
      }
      counts.set(id, count)
    }
    return counts
  }, [entriesInCategory, membership])

  const results = useMemo(() => {
    const filtered = search.category
      ? entriesInSource.filter((entry) => entry.category === search.category)
      : entriesInSource
    return searchKeywords(filtered, query)
  }, [entriesInSource, search.category, query])

  const visible = search.page * PAGE_SIZE
  const activeUsedInLoading = Boolean(
    search.usedIn && !membership[search.usedIn]
  )

  const headingLabel = query.trim()
    ? "Matching keywords"
    : search.category && search.usedIn
      ? `${categoryLabels.get(search.category)} in ${sourceLabels.get(search.usedIn)}`
      : search.category
        ? (categoryLabels.get(search.category) ?? "Keywords")
        : search.usedIn
          ? `Used in ${sourceLabels.get(search.usedIn)}`
          : "All keywords"

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeading>
        <PageHeadingCopy>
          <PageTitle>Keywords</PageTitle>
          <PageDescription>
            Official game keywords and mechanic definitions, cross-referenced
            across gems, items, modifiers, and passive trees.
          </PageDescription>
          {directory && (
            <PageMeta>
              <span>
                <strong>{directory.entries.length.toLocaleString()}</strong>{" "}
                keywords
              </span>
            </PageMeta>
          )}
        </PageHeadingCopy>
      </PageHeading>

      <PageColumns layout="sidebar">
        <PageSidebar sticky={false} className="max-lg:hidden">
          <SidebarNav aria-label="Keyword filters">
            <SidebarGroup label="Category">
              <li>
                <button
                  type="button"
                  className={sidebarItem}
                  disabled={keywordsQuery.isPending}
                  aria-pressed={search.category === ""}
                  onClick={() => patch({ category: "", page: 1 })}
                >
                  <span>All categories</span>
                  {directory && <small>{entriesInSource.length}</small>}
                </button>
              </li>
              {KEYWORD_CATEGORIES.map(({ id, label }) => (
                <li key={id}>
                  <button
                    type="button"
                    className={sidebarItem}
                    disabled={keywordsQuery.isPending}
                    aria-pressed={search.category === id}
                    onClick={() => patch({ category: id, page: 1 })}
                  >
                    <span>{label}</span>
                    {directory && <small>{categoryCounts.get(id) ?? 0}</small>}
                  </button>
                </li>
              ))}
            </SidebarGroup>
            <SidebarGroup label="Used in">
              <li>
                <button
                  type="button"
                  className={sidebarItem}
                  disabled={keywordsQuery.isPending}
                  aria-pressed={search.usedIn === ""}
                  onClick={() => patch({ usedIn: "", page: 1 })}
                >
                  <span>Anywhere</span>
                  {directory && <small>{entriesInCategory.length}</small>}
                </button>
              </li>
              {KEYWORD_SOURCE_KINDS.map(({ id, label }) => {
                const count = sourceCounts.get(id)
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className={sidebarItem}
                      disabled={keywordsQuery.isPending}
                      aria-pressed={search.usedIn === id}
                      onClick={() => patch({ usedIn: id, page: 1 })}
                    >
                      <span>{label}</span>
                      <small>{count !== undefined ? count : "…"}</small>
                    </button>
                  </li>
                )
              })}
            </SidebarGroup>
          </SidebarNav>
        </PageSidebar>

        <PageMain>
          <div className="flex flex-wrap items-end gap-4">
            <ReferenceSearchField
              id="keyword-search"
              label="Search keywords"
              placeholder="Search keywords, mechanics, or definitions (e.g. Blood Ground, Affinity)…"
              disabled={keywordsQuery.isPending}
              value={search.q}
              onChange={(q) => patch({ q, page: 1 })}
              className="max-w-180 min-w-0 flex-1 max-sm:basis-full"
            />
            {/* The sidebar holds these from lg up. */}
            <ReferenceSelect
              id="keyword-category"
              disabled={keywordsQuery.isPending}
              label="Category"
              value={search.category}
              options={[
                { value: "", label: "All categories" },
                ...KEYWORD_CATEGORIES.map(({ id, label }) => ({
                  value: id,
                  label,
                })),
              ]}
              onChange={(category) =>
                patch({
                  category: category as KeywordSearch["category"],
                  page: 1,
                })
              }
              className="lg:hidden"
            />
            <ReferenceSelect
              id="keyword-used-in"
              disabled={keywordsQuery.isPending}
              label="Used in"
              value={search.usedIn}
              options={[
                { value: "", label: "Anywhere" },
                ...KEYWORD_SOURCE_KINDS.map(({ id, label }) => ({
                  value: id,
                  label,
                })),
              ]}
              onChange={(usedIn) =>
                patch({
                  usedIn: usedIn as KeywordSearch["usedIn"],
                  page: 1,
                })
              }
              className="lg:hidden"
            />
          </div>

          {keywordsQuery.isError ? (
            <Note className="mt-6" role="alert">
              Keyword reference could not be loaded.{" "}
              <Button
                variant="link"
                size="bare"
                onClick={() => void keywordsQuery.refetch()}
              >
                Try again
              </Button>
            </Note>
          ) : keywordsQuery.isPending || activeUsedInLoading ? (
            <p className="py-8 text-sm text-ink-muted" role="status">
              Loading keywords…
            </p>
          ) : results.length === 0 ? (
            <EmptyState frame="dashed" className="mt-8">
              {search.q.trim()
                ? `No keywords match “${search.q}” with the current filters.`
                : "No keywords match the current filters."}
            </EmptyState>
          ) : (
            <Section className="mt-8 border-t-0 pt-0" aria-label="Keywords">
              <SectionHeader>
                <SectionTitle>
                  {headingLabel}
                  <SectionCount>
                    {results.length.toLocaleString()} results
                  </SectionCount>
                </SectionTitle>
              </SectionHeader>
              <ul className={framedGrid}>
                {results.slice(0, visible).map((entry) => (
                  <li
                    key={entry.slug}
                    className={cn(framedCell, "flex min-w-0 items-stretch")}
                  >
                    <Link
                      to="/keywords/$slug"
                      params={{ slug: entry.slug }}
                      search={defaultKeywordSearch}
                      className="flex h-full min-w-0 flex-1 flex-col gap-1.5 px-4 py-3.5 transition-colors duration-120 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      <span className="text-sm font-medium text-ink">
                        {entry.term}
                      </span>
                      <span className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                        {entry.plainDefinition}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {results.length > visible && (
                <div className="mt-6 flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => patch({ page: search.page + 1 })}
                  >
                    Show more ({results.length - visible} remaining)
                  </Button>
                </div>
              )}
            </Section>
          )}
        </PageMain>
      </PageColumns>
    </div>
  )
}
