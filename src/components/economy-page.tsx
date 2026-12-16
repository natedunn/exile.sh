import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowUpRight, CircleHelp, Gem } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { ItemRow } from "../../shared/economy"
import { currencySlug } from "../../shared/currency-slug"
import { isEconomyStale } from "../../shared/freshness"
import {
  CategoryGroup,
  CategoryPicker,
  Freshness,
} from "./economy/category-sidebar"
import { CurrencyTable } from "./economy/currency-table"
import { MoversSection } from "./economy/movers"
import { EmptyAction } from "./economy/shared"
import { MarketFilters } from "./economy/workspace-header"
import {
  PageColumns,
  PageMain,
  PageSidebar,
  SidebarGroup,
  SidebarNav,
  sidebarItem,
} from "./ui/page-layout"
import { StatusDot } from "./ui/badge"
import { EmptyState, EmptyStateText, EmptyStateTitle } from "./ui/empty-state"
import { Note } from "./ui/note"
import {
  PageActions,
  PageArt,
  PageHeading,
  PageHeadingCopy,
  PageMeta,
  PageTitle,
} from "./ui/page-heading"
import { Skeleton } from "./ui/skeleton"
import { CATEGORIES, itemInfo } from "../lib/catalog"
import { useCRPC } from "../lib/convex/crpc"
import type { Filters } from "../lib/economy-filters"
import { utc } from "../lib/format"
import { useMarket } from "../lib/use-market"
import { useWatchlist } from "../lib/use-saved-list"

export { filters, defaultFilters } from "../lib/economy-filters"
export type { Filters } from "../lib/economy-filters"

export function EconomyPage({
  f,
  patch,
  moversPage = false,
}: {
  f: Filters
  patch: (values: Partial<Filters>) => void
  moversPage?: boolean
}) {
  const crpc = useCRPC()
  const navigate = useNavigate()
  const { query, rows, displayQuote, quoteIndex, value } = useMarket(f)
  const moverQuery = useQuery({
    ...crpc.economy.movers.queryOptions({ league: f.league, period: f.period }),
    enabled: moversPage,
  })
  const { favorites, toggleFavorite, storageError } = useWatchlist()
  const [now, setNow] = useState(0)
  const search = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        event.key.toLowerCase() !== "f" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        !search.current ||
        target?.closest("input, textarea, select, [contenteditable]")
      )
        return
      event.preventDefault()
      search.current.focus()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const data = query.data
  const categoryOptions = CATEGORIES.map((category) => {
    const categoryRows = rows.filter(
      (row) =>
        category === "All currencies" || itemInfo(row.id).category === category
    )
    const mostTraded = categoryRows.reduce<ItemRow | undefined>(
      (best, row) =>
        !best || row.volume * row.price > best.volume * best.price ? row : best,
      undefined
    )
    return { category, count: categoryRows.length, mostTraded }
  }).filter(({ category, count }) => count > 0 || category === "All currencies")

  const visible = rows
    .filter((row) => {
      const item = itemInfo(row.id)
      return (
        (f.category === "All currencies" || item.category === f.category) &&
        item.name.toLowerCase().includes(f.q.toLowerCase()) &&
        (!f.favorites || favorites.includes(row.id))
      )
    })
    .sort((a, b) => {
      let difference = 0
      if (f.sort === "name")
        difference = itemInfo(a.id).name.localeCompare(itemInfo(b.id).name)
      else if (f.sort === "change") {
        const aValue = a.changes[quoteIndex(a.id)]
        const bValue = b.changes[quoteIndex(b.id)]
        if (aValue === null) return 1
        if (bValue === null) return -1
        difference = aValue - bValue
      } else {
        difference =
          f.sort === "volume"
            ? a.volume * a.price - b.volume * b.price
            : a.price - b.price
      }
      return (
        (f.dir === "asc" ? difference : -difference) || a.id.localeCompare(b.id)
      )
    })
  const pages = Math.max(1, Math.ceil(visible.length / 25))
  const page = Math.min(f.page, pages)
  const displayed = visible.slice((page - 1) * 25, page * 25)

  const metrics = new Map(
    (moverQuery.data?.hour === data?.hour &&
    moverQuery.data?.period === f.period
      ? moverQuery.data.rows
      : []
    ).map((row) => [row.id, row])
  )
  const moverChange = (row: ItemRow) =>
    metrics.get(row.id)?.changes[quoteIndex(row.id)] ?? null
  const movers = rows.filter(
    (row) =>
      metrics.get(row.id)?.eligible[quoteIndex(row.id)] &&
      moverChange(row) !== null
  )
  const rising = [...movers]
    .filter((row) => moverChange(row)! > 0)
    .sort(
      (a, b) => moverChange(b)! - moverChange(a)! || a.id.localeCompare(b.id)
    )
    .slice(0, 50)
  const falling = [...movers]
    .filter((row) => moverChange(row)! < 0)
    .sort(
      (a, b) => moverChange(a)! - moverChange(b)! || a.id.localeCompare(b.id)
    )
    .slice(0, 50)

  const stale = !!data && isEconomyStale(data.hour, now)
  const delayNotice =
    data && stale
      ? `Updates are delayed. Latest available data: ${utc(data.hour)}.`
      : undefined
  const openItem = (id: string) =>
    void navigate({
      to: "/currency/$slug",
      params: { slug: currencySlug(id) },
      search: f,
    })

  return (
    <>
      <PageHeading>
        <PageHeadingCopy>
          <PageTitle>
            {moversPage ? "Market movers" : "Exchange economy"}
          </PageTitle>
          <PageMeta>
            <span>
              <strong>{f.league}</strong>
            </span>
            <span>
              {data
                ? `Updated ${utc(data.hour)}`
                : query.isPending
                  ? "Reading the market"
                  : "No completed hour yet"}
            </span>
          </PageMeta>
        </PageHeadingCopy>
        <PageActions className="items-end gap-4 max-sm:w-full">
          <MarketFilters f={f} patch={patch} delayNotice={delayNotice} />
        </PageActions>
        <PageArt
          src="/art/economy-masthead.png"
          width="190"
          height="100"
          fetchPriority="high"
          className="opacity-60"
        />
      </PageHeading>

      {storageError && (
        <Note
          size="sm"
          className="mt-6 border border-brand-deep bg-notice px-4 py-3 text-brand-ink"
        >
          Your browser could not save favorites. They will last only for this
          session.
        </Note>
      )}

      <PageColumns layout="sidebar">
        <PageSidebar className="grid content-start gap-7">
          <SidebarNav aria-label="Economy views">
            <SidebarGroup label="Views">
              <li>
                <Link
                  to="/economy/market"
                  search={f}
                  aria-current={!moversPage ? "page" : undefined}
                  className={sidebarItem}
                >
                  <Gem aria-hidden="true" />
                  <span>Currency market</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/economy/movers"
                  search={f}
                  aria-current={moversPage ? "page" : undefined}
                  className={sidebarItem}
                >
                  <ArrowUpRight aria-hidden="true" />
                  <span>Market movers</span>
                </Link>
              </li>
            </SidebarGroup>
          </SidebarNav>
          {!moversPage && data && (
            <SidebarNav
              aria-label="Currency categories"
              className="max-lg:hidden"
            >
              <CategoryGroup
                f={f}
                patch={patch}
                options={categoryOptions}
                favoriteCount={
                  rows.filter((row) => favorites.includes(row.id)).length
                }
              />
            </SidebarNav>
          )}
          {data && (
            <Freshness hour={data.hour} now={now} delayNotice={delayNotice} />
          )}
        </PageSidebar>
        <PageMain>
          {query.isPending || (query.isFetching && !query.data) ? (
            <div className="grid gap-3 mono-label text-ink-muted" role="status">
              <span className="flex items-center gap-2">
                <StatusDot /> Reading the market…
              </span>
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : query.isError ? (
            <EmptyState>
              <CircleHelp />
              <EmptyStateTitle>
                The market is temporarily unavailable.
              </EmptyStateTitle>
              <EmptyStateText>
                Your filters and favorites are safe. Try loading the data again.
              </EmptyStateText>
              <EmptyAction onClick={() => void query.refetch()}>
                Retry
              </EmptyAction>
            </EmptyState>
          ) : !data ? (
            <EmptyState>
              <Gem />
              <EmptyStateTitle>No exchange data yet.</EmptyStateTitle>
              <EmptyStateText>
                No completed exchange hours have been imported for this league
                yet.
              </EmptyStateText>
              <Note>
                Choose another league or return after collection begins.
              </Note>
            </EmptyState>
          ) : moversPage ? (
            <MoversSection
              f={f}
              patch={patch}
              status={
                moverQuery.isError
                  ? "error"
                  : moverQuery.isPending || moverQuery.data?.hour !== data.hour
                    ? "loading"
                    : "ready"
              }
              hasComparison={moverQuery.data?.hasComparison ?? false}
              rising={rising}
              falling={falling}
              change={moverChange}
              value={value}
              displayQuote={displayQuote}
              quoteIndex={quoteIndex}
              retry={() => void moverQuery.refetch()}
            />
          ) : (
            <div className="grid gap-4">
              <CategoryPicker f={f} patch={patch} options={categoryOptions} />
              <CurrencyTable
                f={f}
                patch={patch}
                search={search}
                displayed={displayed}
                total={visible.length}
                page={page}
                pages={pages}
                favorites={favorites}
                toggleFavorite={toggleFavorite}
                displayQuote={displayQuote}
                quoteIndex={quoteIndex}
                value={value}
                openItem={openItem}
              />
            </div>
          )}

          <Note className="mt-10 flex items-center gap-2 border-t border-rule pt-6 [&_a]:text-brand-ink [&_a]:underline [&_a]:decoration-dotted [&_a]:underline-offset-4 [&>svg]:shrink-0 [&>svg]:text-brand">
            <CircleHelp size={15} />
            <span>
              Prices reflect completed exchange trades, not live offers. Thin
              markets can be volatile.{" "}
              <Link to="/methodology" search={f}>
                Read the methodology.
              </Link>
            </span>
          </Note>
        </PageMain>
      </PageColumns>
    </>
  )
}
