import * as React from "react"
import { Link } from "@tanstack/react-router"
import type { LinkComponentProps } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { cn } from "cn"

/* Every page opens the same way: an optional way back, the serif title,
 * its facts and a line of copy on the left, actions on the right, and a
 * hairline before the content that runs the full width of the frame. Index pages may set dithered art behind the
 * right edge with PageArt. */
function PageHeading({ className, ...props }: React.ComponentProps<"header">) {
  return (
    <header
      data-slot="page-heading"
      className={cn(
        "relative isolate -mx-(--shell-gutter) flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b border-rule px-(--shell-gutter) pt-10 pb-8 max-sm:pt-7 max-sm:pb-6",
        className
      )}
      {...props}
    />
  )
}

function PageHeadingCopy({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-heading-copy"
      className={cn("relative z-1 grid min-w-0 gap-3", className)}
      {...props}
    />
  )
}

function PageTitle({ className, ...props }: React.ComponentProps<"h1">) {
  return (
    <h1
      data-slot="page-title"
      className={cn(
        "display text-5xl text-ink max-sm:text-4xl [&>span]:text-brand",
        className
      )}
      {...props}
    />
  )
}

/* Mono facts under the title, separated by bronze diamonds. */
function PageMeta({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-meta"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 mono-label text-ink-muted [&_strong]:font-medium [&_strong]:text-brand-ink [&>span]:inline-flex [&>span]:items-center [&>span]:gap-2 [&>span+span]:before:size-1 [&>span+span]:before:rotate-45 [&>span+span]:before:bg-brand [&>span+span]:before:content-['']",
        className
      )}
      {...props}
    />
  )
}

/* One or two sentences on what the page is for. */
function PageDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="page-description"
      className={cn(
        "max-w-2xl text-base leading-relaxed text-ink-muted",
        className
      )}
      {...props}
    />
  )
}

function PageActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-actions"
      className={cn(
        "relative z-1 flex shrink-0 flex-wrap items-center gap-2",
        className
      )}
      {...props}
    />
  )
}

/* The parent listing, in the sidebar above PageContents or in a heading. */
function PageBack({
  className,
  placement = "heading",
  children,
  ...props
}: Omit<LinkComponentProps, "children"> & {
  placement?: "heading" | "sidebar"
  children?: React.ReactNode
}) {
  const inSidebar = placement === "sidebar"
  return (
    <Link
      data-slot="page-back"
      className={cn(
        "items-center gap-1.5 text-sm text-ink-muted transition-colors duration-120 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&>svg]:size-3.5",
        inSidebar
          ? "mb-6 flex w-full border-b border-rule pb-4 max-lg:mb-0 max-lg:border-b-0 max-lg:pb-0"
          : "inline-flex justify-self-start",
        className
      )}
      {...props}
    >
      <ArrowLeft aria-hidden="true" />
      {children}
    </Link>
  )
}

/* Dithered masthead art, anchored to the heading's right edge and kept
 * behind the copy and actions. */
function PageArt({ className, ...props }: React.ComponentProps<"img">) {
  return (
    <img
      alt=""
      aria-hidden="true"
      decoding="async"
      className={cn(
        "pointer-events-none absolute right-0 bottom-0 -z-1 h-[calc(100%-8px)] max-h-44 w-auto opacity-70 select-none [image-rendering:pixelated] max-sm:opacity-30",
        className
      )}
      {...props}
    />
  )
}

export {
  PageHeading,
  PageHeadingCopy,
  PageTitle,
  PageMeta,
  PageDescription,
  PageActions,
  PageBack,
  PageArt,
}
