import { createFileRoute } from "@tanstack/react-router"
import { shareMeta } from "../lib/share-meta"
import { gemSlug } from "../../shared/gem-slug"
import { useDeferredValue, useMemo, useState } from "react"
import { GemResult } from "../components/gem-result"
import { ReferenceSearchField } from "../components/reference-search-field"
import { TooltipPinScope } from "../components/tooltip-pins"
import {
  BookmarkedResults,
  framedCell,
  framedGrid,
} from "../components/result-grid"
import { Button } from "../components/ui/button"
import { EmptyState } from "../components/ui/empty-state"
import { Field, FieldLabel } from "../components/ui/field"
import { Note } from "../components/ui/note"
import { NumberStepper } from "../components/ui/number-stepper"
import {
  PageArt,
  PageDescription,
  PageHeading,
  PageHeadingCopy,
  PageMeta,
  PageTitle,
} from "../components/ui/page-heading"
import {
  SectionCount,
  SectionHeader,
  SectionTitle,
} from "../components/ui/section"
import { cn } from "cn"
import type { GemReference } from "../../shared/gems"
import { gemTags, reservesSpirit } from "../lib/gem-display"
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "../components/ui/combobox"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "../components/ui/segmented-control"
import {
  PageColumns,
  PageMain,
  PageSidebar,
  SidebarGroup,
  SidebarNav,
  sidebarItem,
} from "../components/ui/page-layout"
import { useGemCatalogue } from "../lib/use-gem-catalogue"
import { findGems } from "../lib/gem-search"
import { useGemSearchIndex } from "../lib/use-gem-search-index"
import { useGemBookmarks } from "../lib/use-saved-list"
import { searchTags } from "./gems"
import type { GemSearch } from "./gems"

export const Route = createFileRoute("/gems/")({
  head: () =>
    shareMeta({
      title: "PoE2 Skill & Support Gems",
      description:
        "Every Path of Exile 2 skill and support gem: level and quality ranges, effects, requirements and compatible supports.",
      path: "/gems",
      image: "/og/gems",
    }),
  component: GemsPage,
})

const PAGE_SIZE = 60

function GemsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const catalogue = useGemCatalogue()
  const index = useGemSearchIndex()
  const { favorites, toggleFavorite, storageError } = useGemBookmarks()
  const query = search.q
  const level = String(search.level)
  const quality = String(search.quality)
  const visible = search.page * PAGE_SIZE
  const patchSearch = (patch: Partial<GemSearch>) => {
    void navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    })
  }
  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase())
  // Every named gem of the chosen kind; the tag list and its counts follow
  // the kind, as the items page's types follow its catalogue.
  const ofKind = useMemo(
    () =>
      Object.values(catalogue.data?.gems ?? {}).filter(
        (reference) =>
          reference.name &&
          reference.gameId &&
          (search.kind === "all" ||
            (search.kind === "spirit"
              ? reservesSpirit(reference, catalogue.data?.headers)
              : reference.support === (search.kind === "support")))
      ),
    [catalogue.data, search.kind]
  )
  // A gem must carry every chosen tag. The tags still on offer, and their
  // counts, are those of the gems left after that narrowing.
  const selectedTags = useMemo(() => searchTags(search.tags), [search.tags])
  const tagged = useMemo(
    () =>
      ofKind.filter((reference) => {
        const own = gemTagList(reference)
        return selectedTags.every((tag) => own.includes(tag))
      }),
    [ofKind, selectedTags]
  )
  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const reference of tagged)
      for (const tag of new Set(gemTagList(reference)))
        if (!selectedTags.includes(tag))
          counts.set(tag, (counts.get(tag) ?? 0) + 1)
    return counts
  }, [tagged, selectedTags])
  const tags = [...tagCounts.keys()].sort((a, b) => a.localeCompare(b))
  const setTags = (next: string[]) =>
    patchSearch({ tags: next.join(","), page: 1 })
  const results = useMemo(
    () => findGems(tagged, index.data, deferredQuery),
    [tagged, index.data, deferredQuery]
  )
  const bookmarkSet = new Set(favorites)
  // Bookmarks lead a search; with no search they have their own section.
  const ordered = deferredQuery
    ? [
        ...results.filter(({ reference }) => bookmarkSet.has(reference.gameId)),
        ...results.filter(
          ({ reference }) => !bookmarkSet.has(reference.gameId)
        ),
      ]
    : results
  const pinned = deferredQuery
    ? []
    : results.filter(({ reference }) => bookmarkSet.has(reference.gameId))
  const renderGem =
    (className: string) =>
    ({ reference, match }: (typeof results)[number]) =>
      catalogue.data && (
        <GemResult
          key={reference.gameId}
          reference={reference}
          match={match}
          level={level}
          quality={quality}
          slug={gemSlug(catalogue.data, reference)}
          headers={catalogue.data.headers}
          search={search}
          bookmarked={bookmarkSet.has(reference.gameId)}
          onBookmarkedChange={() => toggleFavorite(reference.gameId)}
          className={className}
        />
      )

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeading>
        <PageHeadingCopy>
          <PageTitle>Gems</PageTitle>
          <PageMeta>
            <span>Skills &amp; supports</span>
          </PageMeta>
          <PageDescription>
            Search every skill, support and spirit gem by name, tag or effect,
            and preview them at any level and quality.
          </PageDescription>
        </PageHeadingCopy>
        <PageArt
          src="/art/gems-masthead.png"
          width="190"
          height="100"
          fetchPriority="high"
        />
      </PageHeading>
      <PageColumns layout="sidebar">
        <PageSidebar className="grid content-start gap-7 max-lg:hidden">
          <SidebarNav aria-label="Gem filters">
            <SidebarGroup label="Gem type">
              {kinds.map(([kind, label]) => (
                <li key={kind}>
                  <button
                    type="button"
                    className={sidebarItem}
                    disabled={catalogue.isPending}
                    aria-pressed={search.kind === kind}
                    onClick={() => patchSearch({ kind, tags: "", page: 1 })}
                  >
                    <span>{label}</span>
                  </button>
                </li>
              ))}
            </SidebarGroup>
          </SidebarNav>
          <TagCombobox
            id="gem-tag-filter"
            tags={tags}
            counts={tagCounts}
            value={selectedTags}
            disabled={catalogue.isPending}
            onChange={setTags}
            className="px-3"
          />
        </PageSidebar>
        <PageMain>
          <div className="flex flex-wrap items-end gap-4">
            <ReferenceSearchField
              label="Search gems"
              placeholder="Name, tag, description, or effect text"
              id="gem-search"
              value={query}
              onChange={(value) => patchSearch({ q: value, page: 1 })}
              className="max-w-180 min-w-0 flex-1 max-sm:basis-full"
            />
            <Field>
              <FieldLabel htmlFor="gem-level">Skill gem level</FieldLabel>
              <NumberStepper
                id="gem-level"
                label="Skill gem level"
                value={Number(level)}
                min={1}
                max={40}
                onValueChange={(value) => patchSearch({ level: value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="gem-quality">Gem quality</FieldLabel>
              <NumberStepper
                id="gem-quality"
                label="Gem quality"
                value={Number(quality)}
                min={0}
                max={62}
                suffix="%"
                onValueChange={(value) => patchSearch({ quality: value })}
              />
            </Field>
            {/* The sidebar holds these from lg up. */}
            <TagCombobox
              id="gem-tag"
              tags={tags}
              counts={tagCounts}
              value={selectedTags}
              disabled={catalogue.isPending}
              onChange={setTags}
              className="max-sm:basis-full lg:hidden"
            />
            <SegmentedControl aria-label="Gem type" className="lg:hidden">
              {kinds.map(([kind, label]) => (
                <SegmentedControlItem
                  key={kind}
                  disabled={catalogue.isPending}
                  active={search.kind === kind}
                  aria-pressed={search.kind === kind}
                  onClick={() => patchSearch({ kind, tags: "", page: 1 })}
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
            {index.isError && (
              <Note className="mt-4" role="status">
                Effect text could not be loaded. Names, tags, and descriptions
                remain searchable.
              </Note>
            )}
            {catalogue.isError ? (
              <Note className="mt-6" role="alert">
                Gem references could not be loaded.
              </Note>
            ) : catalogue.isPending || index.isPending ? (
              <p className="py-8 text-sm text-ink-muted" role="status">
                Loading gems…
              </p>
            ) : (
              <TooltipPinScope maxPinnedTooltips={1}>
                {pinned.length > 0 && (
                  <BookmarkedResults
                    count={pinned.length}
                    noun="gem"
                    className="max-xl:grid-cols-2"
                  >
                    {pinned.map(renderGem(framedCell))}
                  </BookmarkedResults>
                )}
                <SectionHeader className="mt-8 mb-4">
                  <SectionTitle>
                    {query.trim() ? "Results" : resultsHeading(search)}
                    <SectionCount role="status">
                      {results.length} gems
                    </SectionCount>
                  </SectionTitle>
                </SectionHeader>
                {results.length ? (
                  <>
                    <ul
                      data-testid="gem-results"
                      className={cn(framedGrid, "max-xl:grid-cols-2")}
                    >
                      {ordered.slice(0, visible).map(renderGem(framedCell))}
                    </ul>
                    {visible < results.length && (
                      <Button
                        variant="outline"
                        className="mt-4 w-full"
                        onClick={() => patchSearch({ page: search.page + 1 })}
                      >
                        Show more gems ({results.length - visible} remaining)
                      </Button>
                    )}
                  </>
                ) : (
                  <EmptyState frame="dashed" className="mt-4">
                    No gems match that search.
                  </EmptyState>
                )}
              </TooltipPinScope>
            )}
          </div>
        </PageMain>
      </PageColumns>
    </div>
  )
}

const kinds = [
  ["all", "All gems"],
  ["skill", "Skills"],
  ["support", "Supports"],
  ["spirit", "Spirit"],
] as const

/* A gem's tags as the gem page shows them, less "Skill" and "Support":
   the gem type filter already covers those. */
function gemTagList(reference: GemReference) {
  return gemTags(reference).filter(
    (tag) => tag !== "Skill" && tag !== "Support"
  )
}

/* "All gems", "Supports", "Fire skills", "Spirit gems". */
function resultsHeading({ kind, tags }: GemSearch) {
  const noun = {
    all: "gems",
    skill: "skills",
    support: "supports",
    spirit: "spirit gems",
  }[kind]
  if (tags) return `${searchTags(tags).join(" + ")} ${noun}`
  return kind === "all"
    ? "All gems"
    : noun.replace(/^./, (c) => c.toUpperCase())
}

/* Tags are many, so the filter is typed: a field that narrows the list as
   you type, each tag with its count among the gems still shown. A picked
   tag becomes a chip under the field and the field clears for the next;
   each chip removes its tag, as does Backspace in an empty field. */
function TagCombobox({
  id,
  tags,
  counts,
  value,
  disabled,
  onChange,
  className,
}: {
  id: string
  tags: string[]
  counts: Map<string, number>
  value: string[]
  disabled?: boolean
  onChange: (tags: string[]) => void
  className?: string
}) {
  const [query, setQuery] = useState("")
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>Tags</FieldLabel>
      <Combobox
        multiple
        // Enter takes the first match, so tags can be typed one after another.
        autoHighlight
        items={tags}
        value={value}
        onValueChange={(next: string[]) => {
          onChange(next)
          setQuery("")
        }}
        inputValue={query}
        onInputValueChange={setQuery}
        disabled={disabled}
      >
        <ComboboxInput
          id={id}
          placeholder={value.length ? "Add another tag…" : "Type a tag…"}
          disabled={disabled}
          onKeyDown={(event) => {
            // The chips sit under the field rather than in it, so Base UI's
            // own Backspace handling does not reach them.
            if (event.key === "Backspace" && !query && value.length)
              onChange(value.slice(0, -1))
          }}
          className="w-full"
        />
        <ComboboxContent>
          <ComboboxEmpty>No tags match.</ComboboxEmpty>
          <ComboboxList>
            {(tag: string) => (
              <ComboboxItem key={tag} value={tag}>
                <span className="min-w-0 flex-1 truncate">{tag}</span>
                <span className="text-ink-faint">{counts.get(tag)}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
        {value.length > 0 && (
          <ComboboxChips aria-label="Chosen tags">
            {value.map((tag) => (
              <ComboboxChip key={tag} removeLabel={`Remove ${tag} tag`}>
                {tag}
              </ComboboxChip>
            ))}
          </ComboboxChips>
        )}
      </Combobox>
    </Field>
  )
}
