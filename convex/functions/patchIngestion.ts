import { z } from "zod"
import { privateAction } from "../lib/crpc"
import { createPatchStoreCaller } from "./generated/patchStore.runtime"
import { createPatchIngestionCaller } from "./generated/patchIngestion.runtime"
import {
  PATCH_COMMUNITY_LIST,
  PATCH_FORUM,
  PATCH_THREAD_ID,
  isCommunityPatchId,
  parseCommunityPatchList,
  parseCommunityPatchPost,
  parsePatchForum,
  parsePatchPost,
  patchCommunityPostApiUrl,
  patchOfficialUrl,
  patchThreadIdFromNewsId,
} from "../../shared/forum-news"
import { fetchForum } from "../../shared/fetch-forum"

export const post = privateAction
  .input(z.object({ threadId: z.string().regex(PATCH_THREAD_ID) }))
  .action(async ({ ctx, input }) => {
    const store = createPatchStoreCaller(ctx)
    const token = crypto.randomUUID()
    if (!(await store.acquire({ ...input, token }))) return
    try {
      const url = patchOfficialUrl(input.threadId)
      const parsed = isCommunityPatchId(input.threadId)
        ? parseCommunityPatchPost(
            await fetchForum(patchCommunityPostApiUrl(input.threadId)),
            url
          )
        : parsePatchPost(await fetchForum(url), url)
      await store.finish({ ...input, token, post: parsed, error: "" })
    } catch (error) {
      const message = (
        error instanceof Error ? error.message : "Unknown forum error"
      ).slice(0, 300)
      console.warn(`Patch ${input.threadId}: ${message}`)
      await store.finish({ ...input, token, error: message })
    }
  })

export const poll = privateAction
  .input(z.object({}))
  .action(async ({ ctx }) => {
    const [communityResult, forumResult] = await Promise.allSettled([
      fetchForum(PATCH_COMMUNITY_LIST).then(parseCommunityPatchList),
      fetchForum(PATCH_FORUM).then(parsePatchForum),
    ])
    const combined = [
      ...(communityResult.status === "fulfilled" ? communityResult.value : []),
      ...(forumResult.status === "fulfilled" ? forumResult.value : []),
    ]
    if (!combined.length) {
      const reason =
        communityResult.status === "rejected"
          ? communityResult.reason
          : forumResult.status === "rejected"
            ? forumResult.reason
            : new Error("No patch notes discovered")
      throw reason
    }
    const items = [...new Map(combined.map((item) => [item.id, item])).values()]
      .sort((a, b) => b.date - a.date)
      .slice(0, 100)
    await createPatchStoreCaller(ctx).discover({
      items: items.map((item) => ({
        threadId: patchThreadIdFromNewsId(item.id),
        title: item.title,
        publishedAt: item.date,
      })),
    })
    const importer = createPatchIngestionCaller(ctx)
    // Each import has its own transaction, retry time, and lease. Space upstream requests.
    for (const [i, item] of items.entries()) {
      await importer.schedule
        .after(i * 2000)
        .post({ threadId: patchThreadIdFromNewsId(item.id) })
    }
    return { discovered: items.length }
  })
