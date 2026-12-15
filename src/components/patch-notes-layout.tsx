import type { ComponentProps } from "react"
import { cn } from "cn"
import {
  AsideSection,
  PageAside,
  PageColumns,
  PageMain,
} from "./ui/page-layout"

/* The patch notes pages, index and post, use the site's content-and-aside
   columns: the posts or the post itself on the left, the reader's notes,
   GGG's posts on X and the source in cards on the right. Under lg the
   cards drop below the content.

   Rows that light up on hover inset their content by `gutter`, which each
   container sets through --shell-gutter: the aside cards' own padding, and
   the bordered feed in the main column. */

const gutter = "px-[var(--shell-gutter)]"

export function NewsPage({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("flex min-w-0 flex-1 flex-col", className)} {...props} />
  )
}

export function NewsStatus({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      role="status"
      className={cn("py-8 text-sm text-ink-muted", className)}
      {...props}
    />
  )
}

export function PatchColumns(props: ComponentProps<"div">) {
  return <PageColumns layout="aside" {...props} />
}

export function PatchMain({ className, ...props }: ComponentProps<"div">) {
  return (
    <PageMain
      className={cn("[--shell-gutter:--spacing(5)]", className)}
      {...props}
    />
  )
}

export function PatchAside(
  props: ComponentProps<"aside"> & { sticky?: boolean }
) {
  return <PageAside {...props} />
}

/* An aside card whose rows run edge to edge: the card keeps no side
   padding of its own and hands its inset to the rows. */
export function PatchCard({ className, ...props }: ComponentProps<"section">) {
  return (
    <AsideSection
      className={cn("gap-0 px-0 [--shell-gutter:--spacing(5)]", className)}
      {...props}
    />
  )
}

/* A card title with something beside it: a count, a link, an action. */
export function PatchSectionHeader({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex min-h-6 items-center gap-4 [&>h2]:min-w-0 [&>h2]:flex-1",
        gutter,
        className
      )}
      {...props}
    />
  )
}

/* Mono caption beside a row: a date, a count, a link-out marker. */
export const feedCaption = "mono-label text-ink-muted"

/* A row that lights up on hover; the whole row is the link. */
export const feedRow =
  "border-b border-rule text-ink transition-[background-color,color] duration-120 last:border-b-0 hover:bg-hover"

export { gutter }
