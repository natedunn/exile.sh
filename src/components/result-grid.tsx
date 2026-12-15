import type * as React from "react"
import { cn } from "cn"
import { SectionCount, SectionHeader, SectionTitle } from "./ui/section"

/* The gems and items result grids. Cells draw their own right and bottom
   rules against the list's left rule, so a short final row closes cleanly
   under the heading rule above it. */
export const resultGrid =
  "m-0 grid list-none grid-cols-3 border-l border-rule-strong p-0 max-lg:grid-cols-2 max-md:grid-cols-1"
export const resultCell =
  "border-r border-b border-rule-strong bg-surface last:border-b"

// The gems and items lists: separate cards with space between them, each
// drawing its own full border. last:border-b restores the bottom rule that
// a result's own row styles drop from the last child.
export const framedGrid =
  "m-0 grid list-none grid-cols-3 gap-3 p-0 max-lg:grid-cols-2 max-md:grid-cols-1"
export const framedCell =
  "rounded border border-rule-strong bg-surface last:border-b"

/* The bookmarked results that lead a gems or items list. */
export function BookmarkedResults({
  count,
  noun,
  className,
  children,
}: {
  /** Extra classes for the grid. */
  className?: string
  count: number
  /** Singular, e.g. "gem". */
  noun: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby="bookmarked-results" className="mb-4">
      <SectionHeader className="mt-8 mb-4">
        <SectionTitle id="bookmarked-results">
          Bookmarks
          <SectionCount>
            {count} {count === 1 ? noun : `${noun}s`}
          </SectionCount>
        </SectionTitle>
      </SectionHeader>
      <ul
        data-testid="bookmarked-results"
        className={cn(framedGrid, className)}
      >
        {children}
      </ul>
    </section>
  )
}
