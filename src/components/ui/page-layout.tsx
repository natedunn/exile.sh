import * as React from "react"
import { cva } from "class-variance-authority"
import type { VariantProps } from "class-variance-authority"
import { cn } from "cn"

/* The body of a content page, under its PageHeading.
 *
 *   sidebar        navigation | content
 *   sidebar-aside  navigation | content | figures   (figures above content
 *                                                     between lg and xl)
 *   aside          content | figures
 *
 * The navigation column is sticky beside long content, and a hairline in
 * the middle of the gap after it runs from the heading's rule down to the
 * footer's. Under lg every
 * column stacks in source order, and a sidebar nav becomes a scrolling row
 * of links (or disappears, for an in-page contents list). */
/* Centred in the column gap: 13rem plus half of gap-x-10 or gap-x-12. */
const sidebarRule =
  "lg:before:pointer-events-none lg:before:absolute lg:before:inset-y-0 lg:before:left-[14.25rem] lg:before:border-l lg:before:border-rule lg:before:content-[''] xl:before:left-[14.5rem]"

const pageColumnsVariants = cva(
  "group/columns relative grid min-w-0 flex-1 items-start gap-x-12 gap-y-8 pt-10 pb-16 max-xl:gap-x-10 max-sm:pt-6 max-sm:pb-12",
  {
    variants: {
      layout: {
        sidebar: cn("lg:grid-cols-[13rem_minmax(0,1fr)]", sidebarRule),
        "sidebar-aside": cn(
          "lg:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[13rem_minmax(0,1fr)_20rem]",
          sidebarRule
        ),
        aside: "lg:grid-cols-[minmax(0,1fr)_20rem]",
      },
    },
    defaultVariants: { layout: "sidebar" },
  }
)

function PageColumns({
  className,
  layout,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof pageColumnsVariants>) {
  return (
    <div
      data-slot="page-columns"
      data-layout={layout ?? "sidebar"}
      className={cn(pageColumnsVariants({ layout }), className)}
      {...props}
    />
  )
}

/* A short navigation stays in view beside long content: sticky, and if the
 * window is too short for it, it scrolls on its own between soft edges.
 * Long filter lists pass sticky={false} and scroll with the page, so they
 * are never a scroll box inside a scroll box. */
function PageSidebar({
  className,
  sticky = true,
  ...props
}: React.ComponentProps<"aside"> & { sticky?: boolean }) {
  return (
    <aside
      data-slot="page-sidebar"
      className={cn(
        "min-w-0 lg:col-start-1 lg:row-span-2 lg:self-start",
        sticky &&
          "lg:sticky lg:top-0 lg:-my-6 lg:max-h-dvh lg:[scrollbar-width:thin] lg:overflow-y-auto lg:overscroll-contain lg:scroll-fade-y lg:py-6",
        className
      )}
      {...props}
    />
  )
}

function PageMain({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-main"
      className={cn(
        "min-w-0 group-data-[layout=aside]/columns:lg:col-start-1 group-data-[layout=aside]/columns:lg:row-start-1 group-data-[layout=sidebar]/columns:lg:sticky group-data-[layout=sidebar]/columns:lg:top-8 group-data-[layout=sidebar]/columns:lg:col-start-2 group-data-[layout=sidebar-aside]/columns:lg:col-start-2 group-data-[layout=sidebar-aside]/columns:lg:row-start-2 group-data-[layout=sidebar-aside]/columns:xl:row-start-1",
        className
      )}
      {...props}
    />
  )
}

/* Figures and controls that belong to the whole page. `sticky` keeps a
 * short column in view beside long content. */
function PageAside({
  className,
  sticky = false,
  ...props
}: React.ComponentProps<"aside"> & { sticky?: boolean }) {
  return (
    <aside
      data-slot="page-aside"
      className={cn(
        "grid min-w-0 gap-8 self-start group-data-[layout=aside]/columns:lg:col-start-2 group-data-[layout=aside]/columns:lg:row-start-1 group-data-[layout=sidebar-aside]/columns:lg:col-start-2 group-data-[layout=sidebar-aside]/columns:lg:row-start-1 group-data-[layout=sidebar-aside]/columns:lg:max-xl:grid-cols-2 group-data-[layout=sidebar-aside]/columns:lg:max-xl:items-start group-data-[layout=sidebar-aside]/columns:xl:col-start-3",
        sticky &&
          "group-data-[layout=aside]/columns:lg:sticky group-data-[layout=aside]/columns:lg:top-6 group-data-[layout=sidebar-aside]/columns:xl:sticky group-data-[layout=sidebar-aside]/columns:xl:top-6",
        className
      )}
      {...props}
    />
  )
}

/* A block of figures or controls in the aside column. */
function AsideSection({
  className,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="aside-section"
      className={cn(
        "grid min-w-0 content-start gap-4 rounded border border-rule bg-surface p-5 max-sm:p-4",
        className
      )}
      {...props}
    />
  )
}

function AsideTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="aside-title"
      className={cn("text-base font-medium text-ink", className)}
      {...props}
    />
  )
}

/* ------------------------------------------------------------ navigation */

/* Under lg the groups dissolve into one scrolling row of links. */
function SidebarNav({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      data-slot="sidebar-nav"
      className={cn(
        "grid content-start gap-7 max-lg:-mx-(--shell-gutter) max-lg:flex max-lg:[scrollbar-width:none] max-lg:gap-1 max-lg:overflow-x-auto max-lg:border-b max-lg:border-rule max-lg:px-(--shell-gutter) max-lg:pb-3",
        className
      )}
      {...props}
    />
  )
}

function SidebarGroup({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { label?: React.ReactNode }) {
  const id = React.useId()
  return (
    <div
      data-slot="sidebar-group"
      role="group"
      aria-labelledby={label ? id : undefined}
      className={cn("grid gap-2 max-lg:contents", className)}
      {...props}
    >
      {label && (
        <p id={id} className="px-3 mono-label text-ink-faint max-lg:hidden">
          {label}
        </p>
      )}
      <ul className="m-0 grid list-none gap-0.5 p-0 max-lg:contents [&>li]:max-lg:shrink-0">
        {children}
      </ul>
    </div>
  )
}

/* A destination in a sidebar: a page or a filter. The current one sits on
 * the masthead's bronze-tinted plate. Put the label in a span and any
 * count in a trailing <small>. */
export const sidebarItem =
  "group/item flex min-h-9 w-full items-center gap-2.5 rounded border border-transparent px-3 py-1.5 text-left text-sm text-ink-muted no-underline transition-[color,background-color,border-color] duration-120 hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus aria-[current]:border-rule-strong aria-[current]:bg-notice-strong aria-[current]:text-ink aria-pressed:border-rule-strong aria-pressed:bg-notice-strong aria-pressed:text-ink max-lg:whitespace-nowrap [&>small]:ml-auto [&>small]:mono-label [&>small]:text-ink-faint aria-[current]:[&>small]:text-brand aria-pressed:[&>small]:text-brand [&>span]:min-w-0 [&>span]:truncate [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-ink-faint aria-[current]:[&>svg]:text-brand aria-pressed:[&>svg]:text-brand"

/* ---------------------------------------------------- in-page contents */

export type ContentsItem = { id: string; label: React.ReactNode }

/** The section whose top has passed the reading line, or the last one
 * once the page is scrolled to the bottom. */
export function useActiveSection(ids: readonly string[], offset = 120) {
  const [active, setActive] = React.useState<string | undefined>(ids[0])
  const key = ids.join("\n")
  React.useEffect(() => {
    const list = key ? key.split("\n") : []
    let frame = 0
    const measure = () => {
      frame = 0
      let current = list[0]
      for (const id of list) {
        const element = document.getElementById(id)
        if (element && element.getBoundingClientRect().top <= offset)
          current = id
      }
      const bottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2
      if (bottom && list.length) current = list[list.length - 1]
      setActive(current)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [key, offset])
  return active
}

/* "On this page": the page's sections on a hairline rail, the one being
 * read marked in bronze. Hidden under lg, where the page reads straight
 * down. */
function PageContents({
  items,
  label = "On this page",
  className,
  children,
}: {
  items: readonly ContentsItem[]
  label?: string
  className?: string
  /** Extra sidebar content under the list, such as controls. */
  children?: React.ReactNode
}) {
  const active = useActiveSection(items.map((item) => item.id))
  const id = React.useId()
  return (
    <nav
      aria-labelledby={id}
      data-slot="page-contents"
      className={cn("grid content-start gap-3 max-lg:hidden", className)}
    >
      <p id={id} className="mono-label text-ink-faint">
        {label}
      </p>
      <ul className="m-0 grid list-none border-l border-rule p-0">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={active === item.id ? "location" : undefined}
              onClick={(event) => {
                const target = document.getElementById(item.id)
                if (!target) return
                event.preventDefault()
                const reduce = window.matchMedia(
                  "(prefers-reduced-motion: reduce)"
                ).matches
                target.scrollIntoView({
                  behavior: reduce ? "auto" : "smooth",
                  block: "start",
                })
                history.replaceState(history.state, "", `#${item.id}`)
              }}
              className="-ml-px block border-l border-transparent py-1.5 pl-4 text-sm leading-snug whitespace-normal text-ink-muted transition-colors duration-120 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus aria-[current]:border-brand aria-[current]:text-ink"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
      {children}
    </nav>
  )
}

export {
  PageColumns,
  PageSidebar,
  PageMain,
  PageAside,
  AsideSection,
  AsideTitle,
  SidebarNav,
  SidebarGroup,
  PageContents,
}
