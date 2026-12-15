import { createFileRoute, notFound } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"
import { cn } from "cn"
import {
  StatsBody,
  StatsList,
  StatsRow,
  StatsSection,
} from "../components/build/stats-ledger"
import { Section } from "../components/ui/section"
import { AsideSection, AsideTitle } from "../components/ui/page-layout"
import {
  NotesBar,
  NotesSheet,
  PatchAnnotationPanel,
  SelectionToolbar,
  usePatchNotes,
} from "../components/patch-annotations"
import { PatchNotesHeading } from "../components/patch-notes-heading"
import {
  NewsPage,
  NewsStatus,
  PatchAside,
  PatchColumns,
  PatchMain,
} from "../components/patch-notes-layout"
import { textLink } from "../components/ui/link-styles"
import { Note } from "../components/ui/note"
import { day } from "../lib/format"
import { pageShareImage } from "../lib/page-share"
import { getPatchPost } from "../lib/patch-notes-server"
import { shareMeta } from "../lib/share-meta"
import { usePatchFreshness } from "../lib/use-patch-freshness"
import { isCommunityPatchId, PATCH_THREAD_ID } from "../../shared/forum-news"
import { useEffect } from "react"

export const Route = createFileRoute("/patch-notes/$threadId")({
  loader: ({ params }) => {
    if (!PATCH_THREAD_ID.test(params.threadId)) throw notFound()
    return getPatchPost({ data: params })
  },
  staleTime: 600_000,
  head: ({ loaderData, params }) =>
    shareMeta({
      title: loaderData?.post?.title ?? "Patch Notes",
      description: `${loaderData?.post?.title ?? "Patch notes"}: official Path of Exile 2 patch notes, formatted for easy reading with a link to the original GGG forum post.`,
      path: `/patch-notes/${params.threadId}`,
      image: pageShareImage("patch-notes"),
    }),
  pendingComponent: () => (
    <NewsPage>
      <PatchNotesHeading title="Patch notes" back />
      <NewsStatus>Loading patch notes…</NewsStatus>
    </NewsPage>
  ),
  component: PatchPostPage,
})

/* The post body is the forum's own HTML, so its voice is set from the
   wrapper: measured prose, bronze links, tables that scroll sideways. */
const postBody = cn(
  "max-w-[72ch] text-base leading-[1.8] wrap-anywhere text-ink-soft",
  // Forum posts open with a stray break; the page heading already leads.
  "[&>:first-child]:mt-0 [&>br:first-child]:hidden [&>br:first-child+*]:mt-0",
  "[&_:is(h2,h3,h4,h5,h6)]:mt-8 [&_:is(h2,h3,h4,h5,h6)]:mb-3.5 [&_:is(h2,h3,h4,h5,h6)]:font-display [&_:is(h2,h3,h4,h5,h6)]:leading-[1.35] [&_:is(h2,h3,h4,h5,h6)]:font-medium [&_h2]:text-2xl [&_h3]:text-xl",
  "[&_:is(p,ul,ol,blockquote,pre,table)]:my-4 [&_:is(ul,ol)]:pl-6.5 [&_li]:my-2 [&_li]:pl-1 [&_ol]:list-decimal [&_ul]:list-disc",
  "[&_a]:text-brand [&_a]:underline [&_a]:underline-offset-3",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-rule-strong [&_blockquote]:pl-5 [&_blockquote]:text-ink-muted",
  "[&_code]:font-mono [&_code]:text-xs [&_pre]:overflow-x-auto [&_pre]:bg-surface [&_pre]:p-4",
  "[&_table]:block [&_table]:w-full [&_table]:max-w-full [&_table]:border-collapse [&_table]:overflow-x-auto [&_table]:text-left",
  "[&_:is(th,td)]:border [&_:is(th,td)]:border-rule [&_:is(th,td)]:px-3 [&_:is(th,td)]:py-2 [&_td]:align-middle [&_td]:text-sm [&_th]:bg-[color-mix(in_oklch,var(--color-surface)_60%,var(--color-paper))] [&_th]:mono-label [&_th]:whitespace-nowrap [&_th]:text-ink-muted",
  "[&_hr]:my-6 [&_hr]:border-rule"
)

/* The post page follows the gem and item pages: the masthead with the way
   back and the original post, the post itself as the content, and the
   figures column holding the reader's notes and the post's details. */
function PatchPostPage() {
  const { post, url } = Route.useLoaderData()
  const { threadId } = Route.useParams()
  const notes = usePatchNotes(threadId, post?.html)
  // Reading a post counts as seeing it, whichever way the reader arrived.
  const { state: readState, markSeen } = usePatchFreshness()
  const postDate = post?.date
  useEffect(() => {
    if (readState && postDate) markSeen({ patch: postDate })
  }, [readState, postDate, markSeen])
  const posted = post?.date
    ? new Date(post.date).toISOString().slice(0, 10)
    : undefined
  return (
    // Under lg, room for the notes button at the foot of the screen.
    <NewsPage className={cn(post && "max-lg:pb-16")}>
      <PatchNotesHeading
        title={post?.title ?? "Patch notes unavailable"}
        back
        meta={
          post?.date && (
            <span>
              <time dateTime={posted}>{day(post.date)}</time>
            </span>
          )
        }
        actions={
          <a
            href={url}
            className={cn(
              textLink,
              "inline-flex items-center gap-1.5 [&_svg]:size-4"
            )}
          >
            Original post <ArrowUpRight aria-hidden="true" />
          </a>
        }
      />
      <PatchColumns>
        <PatchMain>
          {/* Positioned so the Note button can sit on this column's edge. */}
          <Section
            aria-labelledby="patch-post-title"
            className="relative [--shell-gutter:0px]"
          >
            <h2 id="patch-post-title" className="sr-only">
              Changes
            </h2>
            {post ? (
              <article
                ref={notes.articleRef}
                className={postBody}
                aria-label="Patch notes"
                onClick={notes.onArticleClick}
                dangerouslySetInnerHTML={{ __html: post.html }}
              />
            ) : (
              <p className="leading-[1.7] text-ink-muted" role="status">
                This post couldn’t be loaded. You can read it on the official
                forum with the Original post link above.
              </p>
            )}
            <SelectionToolbar notes={notes} />
          </Section>
        </PatchMain>
        <PatchAside sticky>
          {post && <PatchAnnotationPanel notes={notes} title={post.title} />}
          <AsideSection aria-labelledby="patch-details-title">
            <AsideTitle id="patch-details-title">Details</AsideTitle>
            <StatsBody>
              <StatsSection>
                <StatsList>
                  <StatsRow label="Posted">
                    {post?.date ? (
                      <time dateTime={posted}>{day(post.date)}</time>
                    ) : (
                      "Unknown"
                    )}
                  </StatsRow>
                  <StatsRow label="Source">
                    <a href={url} className="text-brand hover:text-brand-ink">
                      {isCommunityPatchId(threadId)
                        ? "PoE2 community"
                        : "PoE2 forum"}
                    </a>
                  </StatsRow>
                  <StatsRow label="Also on">
                    <a
                      href="https://x.com/pathofexile"
                      className="text-brand hover:text-brand-ink"
                    >
                      @pathofexile
                    </a>
                  </StatsRow>
                </StatsList>
              </StatsSection>
            </StatsBody>
            <Note>
              exile.sh doesn’t write patch notes. Every post is mirrored from
              GGG’s official PoE2 forum, checked hourly, and shown as published.
            </Note>
          </AsideSection>
        </PatchAside>
      </PatchColumns>
      {post && (
        <>
          <NotesBar notes={notes} />
          <NotesSheet notes={notes} title={post.title} />
        </>
      )}
    </NewsPage>
  )
}
