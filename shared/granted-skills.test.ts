import { expect, test } from "vitest"
import { readDataJson } from "./data-test-files"
import { findGrantedSkill, grantedSkillPage } from "./gems"
import type { GemCatalogue } from "./gems"
import { gemBySlug, gemSlug } from "./gem-slug"
import { grantedSkillName, triggeredSkillName } from "./item-tooltip"
import type { ItemCatalogue, ItemReference } from "./item-registry"

const gems = readDataJson<GemCatalogue>("../public/gems/v1/catalogue.json")
const items = readDataJson<ItemCatalogue>("../public/items/v1/catalogue.json")

const lines = (item: ItemReference) =>
  item.kind === "unique"
    ? item.modifiers.map((mod) => mod.text)
    : item.implicits

const skillOf = (item: string, line: string) => {
  const source = items.items[item]
  const name = grantedSkillName(line) ?? triggeredSkillName(line)!
  return findGrantedSkill(gems, name, source)?.skillId
}

test("reads skill names from grant and trigger lines only", () => {
  expect(grantedSkillName("Grants Skill: Level (1-20) Herald of Ash")).toBe(
    "Herald of Ash"
  )
  expect(
    triggeredSkillName("Trigger Spark Skill on killing a Shocked Enemy")
  ).toBe("Spark")
  expect(
    triggeredSkillName("Trigger Decompose every 1.2 metres travelled")
  ).toBe("Decompose")
  expect(
    triggeredSkillName("Trigger skills refund half of Energy spent")
  ).toBeUndefined()
  expect(triggeredSkillName("Herald Skills deal 50% increased Damage")).toBe(
    undefined
  )
})

test("a shared skill name resolves to the version its item grants", () => {
  // A unique's own triggered version, named after the unique.
  expect(
    skillOf(
      "unique-earthbound-voltaic-staff",
      "Trigger Spark Skill on killing a Shocked Enemy"
    )
  ).toBe("UniqueEarthboundTriggeredSparkPlayer")
  expect(
    skillOf(
      "unique-corpsewade-iron-greaves",
      "Grants Skill: Level (1-20) Decompose"
    )
  ).toBe("CorpsewadeCorpseCloudPlayer")
  // The same unique's base implicit stays the ordinary gem.
  expect(
    skillOf(
      "unique-earthbound-voltaic-staff",
      "Grants Skill: Level (1-20) Lightning Bolt"
    )
  ).toBe("LightningBoltPlayer")
  // Weapon-specific Parry follows the item class; shields keep plain Parry.
  expect(skillOf("base-shortsword", "Grants Skill: Parry")).toBe(
    "ParrySwordPlayer"
  )
  expect(skillOf("base-parrying-dagger", "Grants Skill: Parry")).toBe(
    "ParryDaggerPlayer"
  )
  expect(skillOf("base-wooden-buckler", "Grants Skill: Parry")).toBe(
    "ParryPlayer"
  )
  // A reservation buff resolves to its gem, not the buff's effect.
  expect(
    skillOf(
      "unique-the-coming-calamity-heroic-armour",
      "Grants Skill: Level (1-20) Herald of Ash"
    )
  ).toBe("HeraldOfAshPlayer")
})

test("every resolved item-granted skill links to a real gem page", () => {
  const unresolved = new Set<string>()
  let resolved = 0
  for (const item of Object.values(items.items))
    for (const line of lines(item)) {
      const name = grantedSkillName(line) ?? triggeredSkillName(line)
      if (!name) continue
      const reference = findGrantedSkill(gems, name, item)
      if (!reference) {
        unresolved.add(name)
        continue
      }
      resolved++
      const page = grantedSkillPage(gems, name, reference, item)
      if (!page) continue
      expect(gemBySlug(gems, gemSlug(gems, page))).toBe(page)
    }
  expect(resolved).toBeGreaterThan(300)
  // Skills the gem catalogue does not carry yet; they keep the line's text.
  expect([...unresolved].sort()).toMatchInlineSnapshot(`
    [
      "Abyssal Pact",
      "Dark Pact",
      "His Dark Horizon",
      "His Grave Command",
    ]
  `)
})
