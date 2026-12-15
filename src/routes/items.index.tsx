import { createFileRoute } from "@tanstack/react-router"
import { useDeferredValue, useMemo } from "react"
import { itemBySlug, searchItems } from "../../shared/item-registry"
import { useItemRegistry } from "../lib/use-item-registry"
import { pageShareImage } from "../lib/page-share"
import { shareMeta } from "../lib/share-meta"
import { Button } from "../components/ui/button"
import { EmptyState } from "../components/ui/empty-state"
import { Note } from "../components/ui/note"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "../components/ui/segmented-control"
import { cn } from "cn"
import {
  PageArt,
  PageDescription,
  PageHeading,
  PageHeadingCopy,
  PageTitle,
  PageMeta,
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
  SectionCount,
  SectionHeader,
  SectionTitle,
} from "../components/ui/section"
import { ReferenceSelect } from "../components/item-registry-controls"
import { ReferenceSearchField } from "../components/reference-search-field"
import { ItemResult } from "../components/item-result"
import { TooltipPinScope } from "../components/tooltip-pins"
import {
  BookmarkedResults,
  framedCell,
  framedGrid,
} from "../components/result-grid"
import { useItemBookmarks } from "../lib/use-saved-list"
import type { ItemSearch } from "./items"

export const Route = createFileRoute("/items/")({
  head: () =>
    shareMeta({
      title: "Items",
      description:
        "Search Path of Exile 2 uniques and bases. Explore unique rolls, implicit modifiers, and base modifier references.",
      path: "/items",
      image: pageShareImage("items"),
    }),
  component: ItemsPage,
})
const PAGE_SIZE = 60
const kindHeading = {
  unique: "All uniques",
  base: "All bases",
  all: "All items",
}

function ItemsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const catalogue = useItemRegistry()
  const query = useDeferredValue(search.q)
  const patch = (value: Partial<ItemSearch>) =>
    void navigate({
      search: (previous) => ({ ...previous, ...value }),
      replace: true,
      resetScroll: false,
    })
  const classes = useMemo(
    () =>
      [
        ...new Set(
          Object.values(catalogue.data?.items ?? {})
            .filter(
              (item) => search.kind === "all" || item.kind === search.kind
            )
            .map((item) => item.itemClass)
        ),
      ].sort(),
    [catalogue.data, search.kind]
  )
  // Items per type in the open catalogue, for the sidebar.
  const classCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of Object.values(catalogue.data?.items ?? {}))
      if (search.kind === "all" || item.kind === search.kind)
        counts.set(item.itemClass, (counts.get(item.itemClass) ?? 0) + 1)
    return counts
  }, [catalogue.data, search.kind])
  const results = useMemo(
    () =>
      catalogue.data
        ? searchItems(catalogue.data, query, search.kind, search.itemClass)
        : [],
    [catalogue.data, query, search.kind, search.itemClass]
  )
  const { favorites, toggleFavorite, storageError } = useItemBookmarks()
  const bookmarkSet = new Set(favorites)
  // Bookmarks lead a search; with no search they have their own section.
  const ordered = query.trim()
    ? [
        ...results.filter((item) => bookmarkSet.has(item.slug)),
        ...results.filter((item) => !bookmarkSet.has(item.slug)),
      ]
    : results
  const pinned = query.trim()
    ? []
    : results.filter((item) => bookmarkSet.has(item.slug))
  const visible = search.page * PAGE_SIZE
  const renderItem = (className: string) => (item: (typeof results)[number]) =>
    catalogue.data && (
      <ItemResult
        key={item.slug}
        item={item}
        base={
          item.kind === "unique" && item.baseSlug
            ? itemBySlug(catalogue.data, item.baseSlug)
            : undefined
        }
        search={search}
        bookmarked={bookmarkSet.has(item.slug)}
        onBookmarkedChange={() => toggleFavorite(item.slug)}
        className={className}
      />
    )
  const catalogues = [
    ["all", "All items"],
    ["unique", "Uniques"],
    ["base", "Bases"],
  ] as const
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeading>
        <PageHeadingCopy>
          <PageTitle>Items</PageTitle>
          <PageMeta>
            <span>Uniques &amp; bases</span>
          </PageMeta>
          <PageDescription>
            Search every unique and base, then open one for its modifiers, stats
            and what can still change it.
          </PageDescription>
        </PageHeadingCopy>
        <PageArt
          src="/art/items-masthead.png"
          width="190"
          height="100"
          fetchPriority="high"
        />
      </PageHeading>
      <PageColumns layout="sidebar">
        <PageSidebar sticky={false} className="max-lg:hidden">
          <SidebarNav aria-label="Item filters">
            <SidebarGroup label="Catalogue">
              {catalogues.map(([kind, label]) => (
                <li key={kind}>
                  <button
                    type="button"
                    className={sidebarItem}
                    disabled={catalogue.isPending}
                    aria-pressed={search.kind === kind}
                    onClick={() => patch({ kind, itemClass: "", page: 1 })}
                  >
                    <span>{label}</span>
                  </button>
                </li>
              ))}
            </SidebarGroup>
            {classes.length > 0 && (
              <SidebarGroup label="Item type">
                <li>
                  <button
                    type="button"
                    className={sidebarItem}
                    aria-pressed={search.itemClass === ""}
                    onClick={() => patch({ itemClass: "", page: 1 })}
                  >
                    <span>All item types</span>
                  </button>
                </li>
                {classes.map((label) => (
                  <li key={label}>
                    <button
                      type="button"
                      className={sidebarItem}
                      aria-pressed={search.itemClass === label}
                      onClick={() => patch({ itemClass: label, page: 1 })}
                    >
                      <span>{label}</span>
                      <small>{classCounts.get(label) ?? 0}</small>
                    </button>
                  </li>
                ))}
              </SidebarGroup>
            )}
          </SidebarNav>
        </PageSidebar>
        <PageMain>
          <div className="flex flex-wrap items-end gap-4">
            <ReferenceSearchField
              id="item-search"
              label="Search items"
              placeholder="Name, base, or modifier text…"
              disabled={catalogue.isPending}
              value={search.q}
              onChange={(q) => patch({ q, page: 1 })}
              className="max-w-180 min-w-0 flex-1 max-sm:basis-full"
            />
            {/* The sidebar holds these from lg up. */}
            <ReferenceSelect
              id="item-class"
              disabled={catalogue.isPending}
              label="Item type"
              value={search.itemClass}
              options={[
                { value: "", label: "All item types" },
                ...classes.map((label) => ({ value: label, label })),
              ]}
              onChange={(itemClass) => patch({ itemClass, page: 1 })}
              className="lg:hidden"
            />
            <SegmentedControl aria-label="Item catalogue" className="lg:hidden">
              {catalogues.map(([kind, label]) => (
                <SegmentedControlItem
                  key={kind}
                  disabled={catalogue.isPending}
                  active={search.kind === kind}
                  aria-pressed={search.kind === kind}
                  onClick={() => patch({ kind, itemClass: "", page: 1 })}
                >
                  {label}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>
          <div className="pt-2">
            {storageError && (
              <Note className="mt-4" role="status">
                Your browser could not save bookmarks. They will last only for
                this session.
              </Note>
            )}
            {catalogue.isError ? (
              <Note className="mt-6" role="alert">
                Item references could not be loaded.{" "}
                <Button
                  variant="link"
                  size="bare"
                  onClick={() => void catalogue.refetch()}
                >
                  Try again
                </Button>
              </Note>
            ) : catalogue.isPending ? (
              <p className="py-8 text-sm text-ink-muted" role="status">
                Loading items…
              </p>
            ) : (
              <TooltipPinScope maxPinnedTooltips={1}>
                {pinned.length > 0 && (
                  <BookmarkedResults
                    count={pinned.length}
                    noun="item"
                    className="max-xl:grid-cols-2"
                  >
                    {pinned.map(renderItem(framedCell))}
                  </BookmarkedResults>
                )}
                <SectionHeader className="mt-8 mb-4">
                  <SectionTitle>
                    {search.q.trim()
                      ? "Results"
                      : search.itemClass || kindHeading[search.kind]}
                    <SectionCount role="status">
                      {results.length.toLocaleString()}{" "}
                      {results.length === 1 ? "item" : "items"}
                    </SectionCount>
                  </SectionTitle>
                </SectionHeader>
                {results.length ? (
                  <>
                    <ul
                      data-testid="item-results"
                      className={cn(framedGrid, "max-xl:grid-cols-2")}
                    >
                      {ordered.slice(0, visible).map(renderItem(framedCell))}
                    </ul>
                    {visible < results.length && (
                      <Button
                        variant="outline"
                        className="mt-4 w-full"
                        onClick={() => patch({ page: search.page + 1 })}
                      >
                        Show more items ({results.length - visible} remaining)
                      </Button>
                    )}
                  </>
                ) : (
                  <EmptyState frame="dashed" className="mt-4">
                    No items match that search.
                  </EmptyState>
                )}
              </TooltipPinScope>
            )}
            <p className="mt-10 border-t border-rule pt-6 text-xs leading-relaxed text-ink-muted">
              Reference data from Path of Building and RePoE. Modifier
              references describe individual eligibility; crafting combination
              validation is still to come.
            </p>
          </div>
        </PageMain>
      </PageColumns>
    </div>
  )
}
