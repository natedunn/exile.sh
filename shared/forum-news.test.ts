import { describe, expect, it } from "vitest"
import {
  parseCommunityPatchList,
  parseCommunityPatchPost,
  parsePatchExcerpt,
  parsePatchForum,
  parsePatchPost,
} from "./forum-news"

function row(id: string, title: string, date = "Sep 10, 2026, 7:39:22 PM") {
  return `<tr><td class="thread"><div class="thread_title"><div class="title"><a href="/forum/view-thread/${id}">${title}</a></div></div><div class="forum_pagination"><a href="/forum/view-thread/${id}/page/2">2</a></div><div class="postBy"><span class="post_date">, ${date}</span></div></td><td class="last_post"><span class="post_date">Sep 12, 2026, 9:00:00 PM</span></td></tr>`
}

describe("patch forum", () => {
  it("skips whitespace and comment nodes before title, date, and opening content", () => {
    const spaced = (html: string) =>
      html.replace(/></g, ">\n  <!-- spacing -->\n<")
    const items = parsePatchForum(
      spaced(`<table>${row("123", "0.5.5 Patch Notes")}</table>`)
    )
    expect(items[0]).toMatchObject({
      title: "0.5.5 Patch Notes",
      date: Date.UTC(2026, 8, 10),
    })
    const html = spaced(
      '<a href="/forum/view-forum/2212">Patch Notes</a><h1>0.5.5 Patch Notes</h1><table><tr><td class="content-container"><div class="contentStart"></div><div class="content"><ul><li>Fixed a crash.</li></ul></div></td></tr></table>'
    )
    expect(parsePatchExcerpt(html)).toBe("Fixed a crash.")
    expect(parsePatchPost(html, items[0].url).html).toContain("Fixed a crash.")
  })
  it("uses original thread links and publication dates, ignores maintenance and deduplicates", () => {
    const html = `<table>${row("123", "0.5.5b Patch Notes")}${row("123", "0.5.5b Patch Notes")}${row("456", "0.5.5 Hotfix 10", "Sep 7, 2026, 8:03:36 PM")}${row("789", "Server Maintenance")}</table>`
    const result = parsePatchForum(html)
    expect(result.map((entry) => entry.id)).toEqual(["forum-123", "forum-456"])
    expect(result[0]).toMatchObject({
      kind: "patch",
      date: Date.UTC(2026, 8, 10),
      url: "https://www.pathofexile.com/forum/view-thread/123",
    })
  })
  it("decodes titles and rejects malformed links, missing dates, and challenge pages", () => {
    expect(
      parsePatchForum(row("123", "Patch Notes &amp; Hotfix"))[0].title
    ).toBe("Patch Notes & Hotfix")
    expect(() =>
      parsePatchForum(row("123/javascript:alert(1)", "Patch Notes"))
    ).toThrow()
    expect(() =>
      parsePatchForum(row("123", "Patch Notes", "invalid"))
    ).toThrow()
    expect(() =>
      parsePatchForum("<html>Please verify you are human</html>")
    ).toThrow()
  })
  it("extracts only the opening post, excluding replies and signatures", () => {
    const html =
      '<div class="content"><table><tr><td class="content-container"><div class="content"><h2>Patch Notes</h2><ul><li>Fixed a crash.</li><li>Improved loot &amp; rewards.</li></ul></div><div class="signature">Not patch content</div></td></tr><tr><td class="content-container"><div class="content">A player reply</div></td></tr></table></div>'
    expect(parsePatchExcerpt(html)).toBe(
      "Fixed a crash. Improved loot & rewards."
    )
    expect(() =>
      parsePatchExcerpt("<div class='content'>Challenge page</div>")
    ).toThrow()
  })
})

describe("formatted patch posts", () => {
  const page = (content: string) =>
    `<a href="/forum/view-forum/2212">Patch Notes</a><h1>0.5.5b Patch Notes</h1><table><tr><td class="content-container"><div class="content">${content}</div><div class="signature">Signature excluded</div></td></tr><tr><td class="content-container"><div class="content">Reply excluded</div></td></tr></table>`
  const url = "https://www.pathofexile.com/forum/view-thread/123"
  it("keeps nested formatting and original links without including replies", () => {
    const result = parsePatchPost(
      page(
        '<h2>Fixes</h2><ul><li>A fix<ul><li><strong>Nested fix</strong></li></ul></li></ul><ol start="3"><li>Third</li></ol><a href="/forum/view-thread/456">Details</a><table><tr><td colspan="2">Value</td></tr></table>'
      ),
      url
    )
    expect(result.title).toBe("0.5.5b Patch Notes")
    expect(result.html).toContain(
      "<ul><li>A fix<ul><li><strong>Nested fix</strong></li></ul></li></ul>"
    )
    expect(result.html).toContain(
      'href="https://www.pathofexile.com/forum/view-thread/456"'
    )
    expect(result.html).toContain('<ol start="3">')
    expect(result.html).not.toMatch(/Signature excluded|Reply excluded/)
  })
  it("strips executable content, unsafe URLs, event handlers, styles and clobbering attributes", () => {
    const result = parsePatchPost(
      page(
        '<script>alert(1)</script><iframe src="https://evil.test"></iframe><p style="display:none" onclick="alert(1)">Safe &amp; sound</p><a href="java&#x73;cript:alert(1)">Bad link</a><img src=x onerror=alert(1)><svg onload=alert(1)></svg><div id="main" name="location">Anchor</div><a href="#main">Jump</a>'
      ),
      url
    )
    expect(result.html).not.toMatch(
      /script|iframe|onclick|onerror|onload|style=|name=|<img|<svg/
    )
    expect(result.html).toContain('id="patch-main"')
    expect(result.html).toContain('href="#patch-main"')
    expect(result.html).toContain("Safe &amp; sound")
  })
  it("rejects unrelated forums and unavailable pages", () => {
    expect(() =>
      parsePatchPost(
        page("Fixes").replace("view-forum/2212", "view-forum/1"),
        url
      )
    ).toThrow()
    expect(() => parsePatchPost("<h1>Challenge</h1>", url)).toThrow()
  })
})

it("loads featured announcement 4000864's layout without mistaking replies for the post", () => {
  const html = `<title>Early Access Patch Notes - 0.5.5 Patch Notes - Forum - Path of Exile</title>
    <table class="forumTable forumPostListTable"><tr class="newsPost"><td colspan="2"><div class="content featured">
    <div id="top"><h2>Content Update 0.5.5 — Path of Exile 2: Forbidden Rites</h2></div>
    <div id="fixes"><h3>Bug Fixes</h3><ul><li>Fixed a crash.</li></ul><a href="#top">Return to top</a></div>
    <style>.newsPost li {margin: 0.5em}</style></div></td></tr>
    <tr class="newsPost newsPostInfo"><td>Posted by staff</td></tr>
    <tr><td class="content-container"><div class="content">nice!</div></td></tr></table>`
  const post = parsePatchPost(
    html,
    "https://www.pathofexile.com/forum/view-thread/4000864"
  )
  expect(post.title).toBe("0.5.5 Patch Notes")
  expect(post.html).toContain("<ul><li>Fixed a crash.</li></ul>")
  expect(post.html).toContain('href="#patch-top"')
  expect(post.html).not.toMatch(/nice!|Posted by|<style/)
  expect(() =>
    parsePatchPost(
      html.replace("Early Access Patch Notes", "Announcements"),
      "https://www.pathofexile.com/forum/view-thread/4000864"
    )
  ).toThrow()
})

describe("parseCommunityPatchList and parseCommunityPatchPost", () => {
  it("parses official staff patch-notes posts from pathofexile2.com and ignores non-staff/other tags", () => {
    const payload = JSON.stringify({
      data: [
        {
          id: 683,
          title: "Content Update 1.0.0 — Path of Exile 2: Full Release",
          createTime: "2026-12-08T01:14:23+00:00",
          author: { staff: true },
          tags: [{ id: "patch-notes" }],
        },
        {
          id: 999,
          title: "Player fake patch notes",
          createTime: "2026-12-09T01:14:23+00:00",
          author: { staff: false },
          tags: [{ id: "patch-notes" }],
        },
        {
          id: 1956,
          title: "1.0.0 Hotfix",
          createTime: "2026-12-11T21:08:58+00:00",
          author: { staff: true },
          tags: [{ id: "patch-notes" }],
        },
      ],
    })
    const items = parseCommunityPatchList(payload)
    expect(items.map((item) => item.id)).toEqual([
      "community-1956",
      "community-683",
    ])
    expect(items[1]).toMatchObject({
      id: "community-683",
      url: "https://pathofexile2.com/community/post/683",
      kind: "patch",
    })
  })

  it("renders sanitized ProseMirror content including spoilers and safe links", () => {
    const payload = JSON.stringify({
      data: {
        id: 683,
        title: "Content Update 1.0.0",
        author: { staff: true },
        tags: [{ id: "patch-notes" }],
        content: {
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 1 },
              content: [{ type: "text", text: "Content Update 1.0.0" }],
            },
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Bug Fixes — Microtransactions" }],
            },
            {
              type: "spoiler",
              content: [
                {
                  type: "bulletList",
                  content: [
                    {
                      type: "listItem",
                      content: [
                        {
                          type: "paragraph",
                          content: [
                            { type: "text", text: "Fixed " },
                            {
                              type: "text",
                              text: "Abyssal Portal Effect",
                              marks: [
                                { type: "bold" },
                                {
                                  type: "link",
                                  attrs: { href: "javascript:alert(1)" },
                                },
                              ],
                            },
                            { type: "text", text: " <script>bad</script> " },
                            {
                              type: "text",
                              text: "details",
                              marks: [
                                {
                                  type: "link",
                                  attrs: { href: "/community/post/1956" },
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    })
    const parsed = parseCommunityPatchPost(
      payload,
      "https://pathofexile2.com/community/post/683"
    )
    expect(parsed.title).toBe("Content Update 1.0.0")
    expect(parsed.html).toContain("<h2>Bug Fixes — Microtransactions</h2>")
    expect(parsed.html).toContain("<strong>Abyssal Portal Effect</strong>")
    expect(parsed.html).toContain(
      'href="https://pathofexile2.com/community/post/1956"'
    )
    expect(parsed.html).not.toContain("javascript:")
    expect(parsed.html).not.toContain("<script>")
  })
})
