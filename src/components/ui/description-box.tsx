import * as React from "react"
import { cn } from "cn"

/* Framed description/definition block shared across gem, currency, and
 * keyword detail pages: subtle bronze border and quiet dithered top wash
 * to offset the primary reference copy from the rest of the page. */
function DescriptionBox({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="description-box"
      className={cn(
        "relative isolate overflow-hidden rounded border border-brand-deep/50 bg-surface px-6 py-5 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:bg-brand before:[mask-image:var(--dither-fade-y-short)] before:[mask-size:auto] before:[mask-repeat:repeat-x] before:opacity-6 before:content-[''] max-sm:px-4 max-sm:py-4",
        className
      )}
      {...props}
    />
  )
}

function DescriptionBoxText({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="description-box-text"
      className={cn(
        "max-w-3xl font-display text-xl leading-relaxed whitespace-pre-line text-ink max-sm:text-lg",
        className
      )}
      {...props}
    />
  )
}

export { DescriptionBox, DescriptionBoxText }
