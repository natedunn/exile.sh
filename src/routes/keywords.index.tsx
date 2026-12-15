import { cn } from "cn"
import { createFileRoute, Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useDeferredValue, useMemo } from "react"
import { dataReleaseKey } from "../../shared/data-assets"
import { buildKeywordDirectory, searchKeywords } from "../../shared/keywords"
import { keywordIndex, loadGemKeywords } from "../lib/gem-keywords"
import { pageShareImage } from "../lib/page-share"
import { shareMeta } from "../lib/share-meta"
import { Button } from "../components/ui/button"
import { EmptyState } from "../components/ui/empty-state"
import { Note } from "../components/ui/note"
import {
  PageHeading,
  PageHeadingCopy,
  PageTitle,
  PageMeta,
} from "../components/ui/page-heading"
import { ReferenceSearchField } from "../components/reference-search-field"
import { framedCell, framedGrid } from "../components/result-grid"
import type { KeywordSearch } from "./keywords"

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

  const patch = (value: Partial<KeywordSearch>) =>
    void navigate({
      search: (previous) => ({ ...previous, ...value }),
      replace: true,
      resetScroll: false,
    })

  const directory = useMemo(() => {
    if (!keywordsQuery.data) return null
    const index = keywordIndex(keywordsQuery.data)
    return buildKeywordDirectory(keywordsQuery.data, index)
  }, [keywordsQuery.data])

  const results = useMemo(
    () => (directory ? searchKeywords(directory.entries, query) : []),
    [directory, query]
  )

  const visible = search.page * PAGE_SIZE

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeading className="-mx-[var(--shell-gutter)] px-[var(--shell-gutter)]">
        <PageHeadingCopy>
          <PageTitle>Keywords</PageTitle>
          <PageMeta>
            {directory
              ? `${directory.entries.length.toLocaleString()} official game keywords cross-referenced across gems, items, modifiers, and passive trees.`
              : "Official game keywords and mechanics."}
          </PageMeta>
        </PageHeadingCopy>
      </PageHeading>

      <div className="mt-6">
        <ReferenceSearchField
          id="keyword-search"
          label="Search keywords"
          placeholder="Search keywords, mechanics, or definitions (e.g. Blood Ground, Affinity)…"
          value={search.q}
          onChange={(q) => patch({ q, page: 1 })}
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
      ) : keywordsQuery.isPending ? (
        <p className="py-8 text-sm text-ink-muted" role="status">
          Loading keywords…
        </p>
      ) : results.length === 0 ? (
        <EmptyState frame="dashed" className="mt-8">
          No keywords match &ldquo;{search.q}&rdquo;.
        </EmptyState>
      ) : (
        <section className="mt-6" aria-label="Keywords">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-lg">
              {query.trim() ? "Matching keywords" : "All keywords"}
            </h2>
            <span className="mono-label text-ink-muted">
              {results.length.toLocaleString()} results
            </span>
          </div>
          <ul className={framedGrid}>
            {results.slice(0, visible).map((entry) => (
              <li
                key={entry.slug}
                className={cn(framedCell, "flex min-w-0 items-stretch")}
              >
                <Link
                  to="/keywords/$slug"
                  params={{ slug: entry.slug }}
                  search={{ q: "", page: 1 }}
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
        </section>
      )}
    </div>
  )
}
