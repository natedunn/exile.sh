import * as React from "react"
import { cn } from "cn"

/* A page section. Sections are separated by space and a quiet hairline,
 * never by a frame; content runs to the column edges. The scroll margin
 * keeps an anchored section clear of the top of the viewport. */
function Section({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="section"
      className={cn(
        "min-w-0 scroll-mt-6 border-t border-rule py-10 first:border-t-0 first:pt-0 max-sm:py-8 max-sm:first:pt-0",
        className
      )}
      {...props}
    />
  )
}

/* Title and optional description on the left; counts, toggles and other
 * controls that act on the section on the right. */
function SectionHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="section-header"
      className={cn(
        "mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3",
        className
      )}
      {...props}
    />
  )
}

function SectionHeading({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="section-heading"
      className={cn("grid min-w-0 gap-1.5", className)}
      {...props}
    />
  )
}

function SectionTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="section-title"
      className={cn(
        "flex flex-wrap items-baseline gap-x-3 gap-y-1 font-display text-2xl leading-tight text-ink",
        className
      )}
      {...props}
    />
  )
}

/* A count or unit trailing the title, e.g. "14 families". */
function SectionCount({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="section-count"
      className={cn("mono-label font-normal text-ink-faint", className)}
      {...props}
    />
  )
}

function SectionDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="section-description"
      className={cn(
        "max-w-2xl text-sm leading-relaxed text-ink-muted",
        className
      )}
      {...props}
    />
  )
}

function SectionActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="section-actions"
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    />
  )
}

export {
  Section,
  SectionHeader,
  SectionHeading,
  SectionTitle,
  SectionCount,
  SectionDescription,
  SectionActions,
}
