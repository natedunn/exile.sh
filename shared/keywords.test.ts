import { describe, expect, it } from "vitest"
import type snapshotType from "../public/gems/v1/keywords.json"
import type labelsType from "../public/gems/v1/keyword-aliases.json"
import type { GemCatalogue } from "./gems"
import type { ItemCatalogue, ModifierCatalogue } from "./item-registry"
import { readDataJson } from "./data-test-files"
import { keywordIndex } from "../src/lib/gem-keywords"
import {
  buildKeywordDirectory,
  findKeywordConnections,
  searchKeywords,
} from "./keywords"

const snapshot = readDataJson<typeof snapshotType>(
  "../public/gems/v1/keywords.json"
)
const labels = readDataJson<typeof labelsType>(
  "../public/gems/v1/keyword-aliases.json"
)
const gems = readDataJson<GemCatalogue>("../public/gems/v1/catalogue.json")
const items = readDataJson<ItemCatalogue>("../public/items/v1/catalogue.json")
const modifiers = readDataJson<ModifierCatalogue>(
  "../public/items/v1/modifiers.json"
)
const passiveTree = readDataJson<{ nodes: Record<string, { id: string; name?: string; stats?: string[]; notable?: boolean; keystone?: boolean; ascendancy?: string }> }>(
  "../public/pob-trees/v4/1_0.json"
)

const data = { ...labels, keywords: snapshot.keywords }
const index = keywordIndex(data)
const directory = buildKeywordDirectory(data, index)

describe("keyword directory and cross-reference index", () => {
  it("builds unique, clean slugs and excludes DNT/UNUSED entries", () => {
    expect(directory.entries.length).toBeGreaterThan(800)
    expect(directory.bySlug.size).toBe(directory.entries.length)
    expect(directory.byKey.size).toBe(directory.entries.length)
    for (const entry of directory.entries) {
      expect(entry.term).not.toMatch(/\[DNT|UNUSED/i)
      expect(entry.slug).toMatch(/^[a-z0-9-]+$/)
    }
    expect(directory.bySlug.get("blood-ground")?.key).toBe("BloodGround")
    expect(directory.bySlug.get("affinity-modifier")?.key).toBe(
      "AffinityModifier"
    )
  })

  it("searches keywords by term, key, alias, and definition", () => {
    const results = searchKeywords(directory.entries, "Blood Ground")
    expect(results[0]?.slug).toBe("blood-ground")
  })

  it("connects Pale Sovereign's Demand to AffinityModifier and not Trinity Affinity", () => {
    const affinityMod = directory.bySlug.get("affinity-modifier")!
    const trinityAffinity = directory.bySlug.get("affinity")!

    const modConnections = findKeywordConnections(
      affinityMod,
      directory,
      index,
      { items }
    )
    expect(modConnections.uniques.map((u) => u.item.name)).toContain(
      "Pale Sovereign's Demand"
    )

    const trinityConnections = findKeywordConnections(
      trinityAffinity,
      directory,
      index,
      { items }
    )
    expect(trinityConnections.uniques.map((u) => u.item.name)).not.toContain(
      "Pale Sovereign's Demand"
    )
  })

  it("cross-references Blood Ground across gems, passives, and related keywords", () => {
    const bloodGround = directory.bySlug.get("blood-ground")!
    const connections = findKeywordConnections(bloodGround, directory, index, {
      gems,
      items,
      modifiers,
      passiveNodes: Object.values(passiveTree.nodes),
    })
    expect(connections.gems.length).toBeGreaterThan(0)
    expect(connections.passives.length).toBeGreaterThan(0)
    expect(connections.relatedKeywords.length).toBeGreaterThan(0)
  })
})
