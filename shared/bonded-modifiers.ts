import type { BuildSnapshot } from "./pob"

// Wisdom of the Maji in the bundled 0_4, 0_5 and 1_0 passive trees:
// Shaman — "Gain the benefits of Bonded modifiers on Runes and Idols".
const wisdomOfTheMaji: Record<string, string | undefined> = {
  "0_4": "42253",
  "0_5": "42253",
  "1_0": "42253",
}

export function hasBondedModifiers(
  spec: BuildSnapshot["treeSpecs"][number] | undefined,
  weapons: "primary" | "swap" | "set3"
) {
  if (!spec) return false
  const node = wisdomOfTheMaji[spec.version]
  if (!node || !spec.nodes.includes(node)) return false
  const active =
    weapons === "primary"
      ? spec.weaponSet1
      : weapons === "swap"
        ? spec.weaponSet2
        : spec.weaponSet3
  const inactive = [spec.weaponSet1, spec.weaponSet2, spec.weaponSet3].filter(
    (list) => list !== active
  )
  return !inactive.some((list) => list?.includes(node)) || !!active?.includes(node)
}
