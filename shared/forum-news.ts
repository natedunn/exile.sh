import { parseDocument } from "htmlparser2"
import { findAll, findOne, getElementsByTagName, textContent } from "domutils"
import { plainExcerpt } from "./news"
import type { NewsItem } from "./news"

export const PATCH_FORUM = "https://www.pathofexile.com/forum/view-forum/2212"
export const PATCH_COMMUNITY_LIST =
  "https://pathofexile2.com/internal-api/community/posts?tags%5B%5D=patch-notes"
export const PATCH_THREAD_ID = /^(?:\d{1,12}|community-\d{1,12})$/

export function isCommunityPatchId(threadId: string) {
  return threadId.startsWith("community-")
}

export function communityPostNumericId(threadId: string) {
  return threadId.slice("community-".length)
}

export function patchThreadIdFromNewsId(id: string) {
  return id.startsWith("forum-") ? id.slice("forum-".length) : id
}

export function patchNewsId(threadId: string) {
  return isCommunityPatchId(threadId) ? threadId : `forum-${threadId}`
}

export function patchOfficialUrl(threadId: string) {
  return isCommunityPatchId(threadId)
    ? `https://pathofexile2.com/community/post/${communityPostNumericId(threadId)}`
    : `https://www.pathofexile.com/forum/view-thread/${threadId}`
}

export function patchCommunityPostApiUrl(threadId: string) {
  return `https://pathofexile2.com/internal-api/community/posts/${communityPostNumericId(threadId)}`
}

export function parsePatchForum(html: string): NewsItem[] {
  const document = parseDocument(html)
  const cells = findAll(
    (node) =>
      node.name === "td" &&
      "class" in node.attribs &&
      node.attribs.class.split(/\s+/).includes("thread"),
    document.children
  )
  const items = cells.flatMap((cell) => {
    const titleNode = findOne(
      (node) => node.attribs.class === "title",
      cell.children
    )
    const link = titleNode && getElementsByTagName("a", titleNode.children)[0]
    const dateNode = findOne(
      (node) => node.attribs.class === "post_date",
      cell.children
    )
    const href = link && "href" in link.attribs ? link.attribs.href : ""
    const id = href.match(/^\/forum\/view-thread\/(\d+)$/)?.[1]
    const title = link ? textContent(link).replace(/\s+/g, " ").trim() : ""
    // The forum exposes localized times without an offset. Keep its published
    // calendar date instead of inventing a UTC time or using the last reply date.
    const dateMatch =
      dateNode &&
      textContent(dateNode).match(/([A-Z][a-z]{2}) (\d{1,2}), (\d{4})/)
    if (
      !id ||
      !title ||
      !dateMatch ||
      !/\bpatch notes?\b|\bhotfix\b/i.test(title)
    )
      return []
    const month = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ].indexOf(dateMatch[1])
    if (month < 0) return []
    const date = Date.UTC(Number(dateMatch[3]), month, Number(dateMatch[2]))
    return [
      {
        id: `forum-${id}`,
        title,
        excerpt:
          "Read the full patch notes on the official Path of Exile forum.",
        date,
        url: `https://www.pathofexile.com/forum/view-thread/${id}`,
        kind: "patch" as const,
      },
    ]
  })
  if (!items.length) throw new Error("No patch threads found in forum response")
  return [...new Map(items.map((item) => [item.id, item])).values()].sort(
    (a, b) => b.date - a.date
  )
}

export function parsePatchExcerpt(html: string): string {
  const document = parseDocument(html)
  const cell = findOne(
    (node) =>
      node.name === "td" &&
      "class" in node.attribs &&
      node.attribs.class.split(/\s+/).includes("content-container"),
    document.children
  )
  const content =
    cell &&
    findOne(
      (node) =>
        "class" in node.attribs &&
        node.attribs.class.split(/\s+/).includes("content"),
      cell.children
    )
  if (!content) throw new Error("Opening patch post not found")
  // Preserve spaces between list entries without including replies or signatures.
  const paragraphs = getElementsByTagName("li", content.children)
  const text = paragraphs.length
    ? paragraphs.map((node) => textContent(node)).join(" ")
    : textContent(content)
  const excerpt = plainExcerpt(text)
  if (!excerpt) throw new Error("Empty patch post")
  return excerpt
}

const allowedTags = new Set([
  "p",
  "div",
  "span",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "blockquote",
  "pre",
  "code",
  "br",
  "hr",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "a",
])
const excludedTags = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "form",
  "input",
  "button",
  "svg",
  "math",
])
const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

export function parsePatchPost(html: string, originalUrl: string) {
  const document = parseDocument(html)
  const forumLink = findOne(
    (node) =>
      node.name === "a" && node.attribs.href === "/forum/view-forum/2212",
    document.children
  )
  // GGG's featured announcements omit both the breadcrumb and the h1.
  const documentTitle = textContent(
    getElementsByTagName("title", document.children).at(0) ?? document
  )
  const announcementTitle = documentTitle.match(
    /^Early Access Patch Notes - (.+) - Forum - Path of Exile$/
  )?.[1]
  const announcement = findOne(
    (node) =>
      node.name === "tr" &&
      "class" in node.attribs &&
      node.attribs.class.split(/\s+/).includes("newsPost"),
    document.children
  )
  if (!forumLink && !(announcementTitle && announcement))
    throw new Error("Thread is not from the PoE2 patch notes forum")
  const titleNode = getElementsByTagName("h1", document.children).at(0)
  const title = titleNode
    ? textContent(titleNode).trim()
    : (announcementTitle ?? "")
  const cell =
    announcement ??
    findOne(
      (node) =>
        node.name === "td" &&
        "class" in node.attribs &&
        node.attribs.class.split(/\s+/).includes("content-container"),
      document.children
    )
  const content =
    cell &&
    findOne(
      (node) =>
        "class" in node.attribs &&
        node.attribs.class.split(/\s+/).includes("content"),
      cell.children
    )
  if (!title || !content || !/\bpatch notes?\b|\bhotfix\b/i.test(title))
    throw new Error("Patch post not found")

  // Rebuild an allowlisted document. Never pass upstream HTML, styles, scripts,
  // event handlers, or unsafe URL protocols through to the browser.
  function render(node: (typeof document.children)[number]): string {
    if (node.type === "text") return escapeHtml(node.data)
    if (!("attribs" in node) || excludedTags.has(node.name)) return ""
    if (/^h[1-6]$/.test(node.name) && textContent(node).trim() === title)
      return ""
    const children = node.children.map(render).join("")
    const tag = node.name === "h1" ? "h2" : node.name
    if (!allowedTags.has(tag)) return children
    let attributes = ""
    if ("id" in node.attribs)
      attributes += ` id="patch-${escapeHtml(node.attribs.id)}"`
    if (tag === "a" && "href" in node.attribs) {
      try {
        const href = node.attribs.href
        const url = new URL(href, originalUrl)
        if (url.protocol === "https:" || url.protocol === "http:") {
          attributes += ` href="${escapeHtml(href.startsWith("#") ? `#patch-${href.slice(1)}` : url.href)}"`
        }
      } catch {
        /* Keep link text when its destination is invalid. */
      }
    }
    if (
      (tag === "td" || tag === "th") &&
      "colspan" in node.attribs &&
      /^\d{1,2}$/.test(node.attribs.colspan)
    )
      attributes += ` colspan="${node.attribs.colspan}"`
    if (
      tag === "ol" &&
      "start" in node.attribs &&
      /^\d{1,4}$/.test(node.attribs.start)
    )
      attributes += ` start="${node.attribs.start}"`
    return `<${tag}${attributes}>${tag === "br" || tag === "hr" ? "" : `${children}</${tag}>`}`
  }
  const body = content.children.map(render).join("")
  if (!body.trim()) throw new Error("Empty patch post")
  return { title, html: body }
}

type CommunityTag = { id?: unknown }
type CommunityPostSummary = {
  id?: unknown
  title?: unknown
  createTime?: unknown
  author?: { staff?: unknown } | null
  tags?: CommunityTag[] | null
  content?: ProseMirrorNode | null
}
type ProseMirrorMark = {
  type?: unknown
  attrs?: Record<string, unknown> | null
}
type ProseMirrorNode = {
  type?: unknown
  text?: unknown
  attrs?: Record<string, unknown> | null
  marks?: ProseMirrorMark[] | null
  content?: ProseMirrorNode[] | null
}

function isOfficialPatchCommunityPost(post: CommunityPostSummary) {
  return (
    typeof post.id === "number" &&
    Number.isInteger(post.id) &&
    post.id > 0 &&
    typeof post.title === "string" &&
    post.title.trim().length > 0 &&
    post.author?.staff === true &&
    Array.isArray(post.tags) &&
    post.tags.some((tag) => tag.id === "patch-notes")
  )
}

export function parseCommunityPatchList(rawJson: string): NewsItem[] {
  const payload = JSON.parse(rawJson) as { data?: CommunityPostSummary[] }
  if (!Array.isArray(payload.data))
    throw new Error("Invalid community patch notes response")
  const items = payload.data.flatMap((post) => {
    if (!isOfficialPatchCommunityPost(post)) return []
    const date =
      typeof post.createTime === "string" ? Date.parse(post.createTime) : NaN
    if (!Number.isFinite(date)) return []
    const id = `community-${post.id}`
    return [
      {
        id,
        title: String(post.title).replace(/\s+/g, " ").trim(),
        excerpt:
          "Read the full patch notes on the official Path of Exile 2 community site.",
        date,
        url: patchOfficialUrl(id),
        kind: "patch" as const,
      },
    ]
  })
  if (!items.length)
    throw new Error("No official patch notes found in community response")
  return [...new Map(items.map((item) => [item.id, item])).values()].sort(
    (a, b) => b.date - a.date
  )
}

function safeHref(raw: unknown, originalUrl: string): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null
  try {
    const url = new URL(raw, originalUrl)
    if (url.protocol === "https:" || url.protocol === "http:") {
      return raw.startsWith("#") ? `#patch-${raw.slice(1)}` : url.href
    }
  } catch {
    return null
  }
  return null
}

export function parseCommunityPatchPost(rawJson: string, originalUrl: string) {
  const payload = JSON.parse(rawJson) as { data?: CommunityPostSummary }
  const post = payload.data
  if (!post || !isOfficialPatchCommunityPost(post) || !post.content)
    throw new Error("Official community patch post not found")
  const title = String(post.title).replace(/\s+/g, " ").trim()

  function plainText(node: ProseMirrorNode): string {
    if (node.type === "text" && typeof node.text === "string") return node.text
    return (node.content ?? []).map(plainText).join("")
  }

  function renderNode(node: ProseMirrorNode): string {
    if (node.type === "text") {
      let out = escapeHtml(typeof node.text === "string" ? node.text : "")
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") out = `<strong>${out}</strong>`
        else if (mark.type === "italic") out = `<em>${out}</em>`
        else if (mark.type === "underline") out = `<u>${out}</u>`
        else if (mark.type === "strike") out = `<s>${out}</s>`
        else if (mark.type === "code") out = `<code>${out}</code>`
        else if (mark.type === "link") {
          const href = safeHref(mark.attrs?.href, originalUrl)
          if (href) out = `<a href="${escapeHtml(href)}">${out}</a>`
        }
      }
      return out
    }
    const children = (node.content ?? []).map(renderNode).join("")
    switch (node.type) {
      case "doc":
        return children
      case "paragraph":
        return children.trim() ? `<p>${children}</p>` : ""
      case "heading": {
        if (plainText(node).trim() === title) return ""
        const rawLevel = Number(node.attrs?.level ?? 2)
        const level = Math.min(6, Math.max(2, Number.isFinite(rawLevel) ? rawLevel : 2))
        return `<h${level}>${children}</h${level}>`
      }
      case "bulletList":
        return `<ul>${children}</ul>`
      case "orderedList": {
        const start = node.attrs?.start
        const attr =
          typeof start === "number" && Number.isInteger(start) && start > 1
            ? ` start="${start}"`
            : ""
        return `<ol${attr}>${children}</ol>`
      }
      case "listItem":
        return `<li>${children}</li>`
      case "blockquote":
        return `<blockquote>${children}</blockquote>`
      case "codeBlock":
        return `<pre><code>${children}</code></pre>`
      case "hardBreak":
        return "<br>"
      case "horizontalRule":
        return "<hr>"
      case "spoiler":
        return children.trim() ? `<div>${children}</div>` : ""
      case "table":
        return `<table><tbody>${children}</tbody></table>`
      case "tableRow":
        return `<tr>${children}</tr>`
      case "tableHeader":
        return `<th>${children}</th>`
      case "tableCell":
        return `<td>${children}</td>`
      default:
        return children
    }
  }

  const body = renderNode(post.content)
  if (!body.trim()) throw new Error("Empty community patch post")
  return { title, html: body }
}
