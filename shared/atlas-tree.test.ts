import {
  readDataJson,
  readDataFileSync as readFileSync,
  existsDataFileSync as existsSync,
} from "./data-test-files"
import type snapshotType1 from "../public/atlas-trees/v2/tree.json"
import type snapshotType2 from "../public/atlas-trees/v2/art.json"
import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"

import choices from "./fixtures/atlas/options.json"
import source from "./fixtures/atlas/Atlas.json"

const tree = readDataJson<typeof snapshotType1>(
  "../public/atlas-trees/v2/tree.json"
)
const art = readDataJson<typeof snapshotType2>(
  "../public/atlas-trees/v2/art.json"
)

describe("Atlas snapshot", () => {
  it("attaches curated choice options cleanly without game markup", () => {
    const choiceCount = Object.keys(choices.nodes).length
    expect(choiceCount).toBeGreaterThanOrEqual(40)
    expect(tree.nodes.filter((node) => node.options?.length)).toHaveLength(
      choiceCount
    )
    for (const [id, choice] of Object.entries(choices.nodes)) {
      const node = tree.nodes.find((candidate) => candidate.id === id)!
      expect(node.options).toEqual(choice.options)
      expect(
        node.options?.every((option) => option.trim() && !option.includes("["))
      ).toBe(true)
    }
  })
  it("retains every non-decorative source node and valid connections", () => {
    const expected = Object.values(source.passives)
      .filter((n) => !n.is_icon_only)
      .map((n) => String(n.hash))
      .sort()
    expect(tree.nodes.map((n) => n.id).sort()).toEqual(expected)
    const ids = new Set(expected)
    expect(
      new Set(tree.edges.map((e) => [e.from, e.to].sort().join(":"))).size
    ).toBe(tree.edges.length)
    for (const edge of tree.edges) {
      expect(ids.has(edge.from) && ids.has(edge.to)).toBe(true)
      expect(edge.from).not.toBe(edge.to)
      expect(edge.path).not.toMatch(/NaN|Infinity/)
    }
    for (const node of tree.nodes) {
      expect(Number.isFinite(node.x) && Number.isFinite(node.y)).toBe(true)
      expect(node.name).not.toBe("")
      expect(node.stats.join(" ")).not.toContain("[")
    }
    for (const root of source.roots) expect(ids.has(String(root))).toBe(true)
  })
  it("pins its source and provides local artwork for every icon", () => {
    expect(
      createHash("sha256")
        .update(readFileSync("shared/fixtures/atlas/Atlas.json"))
        .digest("hex")
    ).toBe(tree.source.sha256)
    for (const node of tree.nodes) {
      const path = (art as Record<string, string>)[node.icon]
      expect(path).toMatch(/^\/atlas-trees\/v\d+\/icons\//)
      expect(existsSync("public" + path)).toBe(true)
    }
  })
})
