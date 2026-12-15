import { Link, useSearch } from "@tanstack/react-router"
import { ExternalLink } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "cn"
import { filters } from "../lib/economy-filters"
import { AccountLink } from "./account-link"
import { SiteNavigation } from "./site-navigation"
import {
  navigationHeight,
  navigationContentHeight,
} from "./ui/navigation-styles"

/* Economy filters ride along in shell links so switching sections never
   loses the reader's league or display currency. */
export function useShellFilters() {
  const search = useSearch({ strict: false })
  return filters.parse(search)
}

/* Gutter and column width for every page; features consume them through
   px-(--shell-gutter) and max-w-(--shell-max-width). */
const shellVars =
  "[--shell-max-width:1400px] [--shell-gutter:--spacing(10)] max-xl:[--shell-gutter:--spacing(8)] max-lg:[--shell-gutter:--spacing(6)] max-sm:[--shell-gutter:--spacing(4)]"

/* "exile" and ".sh" are separate flex items, so the gap lives on the mark
   rather than between them. */
function Wordmark() {
  const f = useShellFilters()
  return (
    <Link
      data-testid="wordmark"
      className="flex items-center font-display text-3xl leading-none font-semibold tracking-[-0.03em] text-ink max-sm:text-2xl"
      to="/"
      search={f}
    >
      exile<span className="text-brand italic">.sh</span>
    </Link>
  )
}

/* Masthead row: wordmark, main navigation, account. */
function Masthead({ className }: { className?: string }) {
  const f = useShellFilters()
  return (
    <div
      className={cn(
        "flex items-center gap-6 px-(--shell-gutter) max-lg:gap-4 max-sm:gap-2 max-sm:py-1",
        className
      )}
    >
      <Wordmark />
      <SiteNavigation filters={f} />
      <AccountLink />
    </div>
  )
}

/* One frame for every page: a centred column ruled on both sides, holding
   the masthead, the content and the colophon. Every rule in the frame is
   the masthead's hairline colour. The column sits a step above the page
   around it, and inside it "paper" means the column's colour, so opaque
   strips (sticky headers, button fills) match the column. A bronze dither
   wash, twice the masthead's height, fades down from the top of the
   content. */
export function SiteLayout({ children }: { children: ReactNode }) {
  const f = useShellFilters()
  return (
    <div
      data-shell="site"
      className={cn(
        "mx-auto flex min-h-dvh max-w-(--shell-max-width) flex-col border-x border-rule bg-paper-raised [--color-paper:var(--color-paper-raised)] max-sm:border-x-0",
        shellVars
      )}
    >
      <header
        data-testid="site-header"
        className={cn(
          navigationHeight,
          "relative shrink-0 border-b border-rule"
        )}
      >
        <Masthead className="h-full" />
      </header>
      <main
        id="main"
        className="relative isolate flex w-full min-w-0 flex-1 flex-col px-(--shell-gutter) before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:-z-1 before:h-30 before:bg-brand before:[mask-image:var(--dither-fade-y-short)] before:[mask-size:auto] before:[mask-repeat:repeat-x] before:opacity-6 before:content-['']"
      >
        {children}
      </main>
      <footer className="shrink-0 border-t border-rule">
        <div className="flex w-full items-center gap-6 px-(--shell-gutter) pt-8 pb-10 font-mono text-label tracking-[0.06em] text-ink-muted max-sm:flex-col max-sm:items-start max-sm:gap-3">
          <Link
            data-testid="footer-brand"
            className="display text-2xl whitespace-nowrap text-ink hover:text-ink"
            to="/"
            search={f}
          >
            exile.sh
          </Link>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="m-0 max-sm:leading-[1.6]">
              Not affiliated with or endorsed by Grinding Gear Games.
            </p>
            <span>Game content © Grinding Gear Games.</span>
          </div>
          <div className="ml-auto flex gap-6 max-sm:ml-0 max-sm:gap-4">
            <Link
              className="flex items-center gap-1.5 tracking-label whitespace-nowrap uppercase hover:text-ink"
              to="/methodology"
              search={f}
            >
              Data & attribution
            </Link>
            <a
              className="flex items-center gap-1.5 tracking-label whitespace-nowrap uppercase hover:text-ink"
              href="https://github.com/natedunn/exile.sh"
            >
              GitHub <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}

/** Viewport-sized workspace for interactive viewers with their own pan and zoom. */
export function ViewerLayout({ children }: { children: ReactNode }) {
  const f = useShellFilters()
  return (
    <div
      data-shell="viewer"
      className={cn("flex h-dvh flex-col overflow-hidden", shellVars)}
    >
      <header
        data-testid="viewer-header"
        className="w-full shrink-0 border-b border-rule-strong"
      >
        <Masthead
          className={cn(
            navigationContentHeight,
            "mx-auto w-full max-w-(--shell-max-width) border-x border-transparent max-sm:border-x-0"
          )}
        />
      </header>
      <main
        id="main"
        className="flex min-h-0 w-full min-w-0 flex-1 overflow-hidden"
      >
        {children}
      </main>
      <footer
        data-testid="viewer-footer"
        className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-rule-strong px-3 py-2 font-mono text-fine leading-[1.4] text-ink-muted"
      >
        <span>Game content © Grinding Gear Games.</span>
        <Link
          className="whitespace-nowrap hover:text-ink"
          to="/methodology"
          search={f}
        >
          Data & attribution
        </Link>
      </footer>
    </div>
  )
}
