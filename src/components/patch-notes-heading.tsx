import type { ReactNode } from "react"
import { cn } from "cn"
import {
  PageActions,
  PageArt,
  PageBack,
  PageHeading,
  PageHeadingCopy,
  PageMeta,
  PageTitle,
} from "./ui/page-heading"

/* The patch notes masthead is every page's heading: the way back on a
   post, a serif title over a mono meta line, dithered art from the right
   and actions beside it. Post titles are long, so a post's title wraps
   and steps down a size. */
export function PatchNotesHeading({
  title,
  meta,
  back = false,
  actions,
}: {
  title: ReactNode
  meta?: ReactNode
  /** A post page: link back to the index and let the title wrap. */
  back?: boolean
  actions?: ReactNode
}) {
  return (
    <PageHeading>
      {back && (
        <PageBack to="/patch-notes" className="relative z-1 basis-full">
          All patch notes
        </PageBack>
      )}
      <PageArt
        src="/art/patch-notes-masthead.png"
        width="170"
        height="100"
        fetchPriority="high"
      />
      <PageHeadingCopy className={cn(back && "max-w-3xl")}>
        <PageTitle
          className={cn(
            back && "text-4xl leading-[1.1] wrap-anywhere max-sm:text-3xl"
          )}
        >
          {title}
        </PageTitle>
        {meta && <PageMeta>{meta}</PageMeta>}
      </PageHeadingCopy>
      {actions && <PageActions>{actions}</PageActions>}
    </PageHeading>
  )
}
