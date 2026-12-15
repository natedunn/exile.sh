import type { GemCatalogue, GemReference } from "./gems"
import { gemSlug } from "./gem-slug"
import type {
  AugmentReference,
  BaseReference,
  ItemCatalogue,
  ModifierCatalogue,
  ModifierReference,
  UniqueReference,
} from "./item-registry"
import type { KeywordData, KeywordIndex } from "../src/lib/gem-keywords"

export type KeywordEntry = {
  key: string
  slug: string
  term: string
  definition: string
  plainDefinition: string
  aliases: string[]
}

export type KeywordDirectory = {
  entries: KeywordEntry[]
  bySlug: Map<string, KeywordEntry>
  byKey: Map<string, KeywordEntry>
}

export type TreeNodeSource = {
  id: string
  name?: string
  icon?: string
  stats?: string[]
  options?: { name?: string; stats?: string[] }[]
  notable?: boolean
  keystone?: boolean
  ascendancy?: string
  atlasSubtree?: string
}

export type KeywordConnectionSources = {
  gems?: GemCatalogue
  items?: ItemCatalogue
  modifiers?: ModifierCatalogue
  passiveNodes?: TreeNodeSource[]
  atlasNodes?: TreeNodeSource[]
}

export type KeywordConnections = {
  relatedKeywords: {
    entry: KeywordEntry
    direction: "referenced" | "referencing"
  }[]
  gems: { gem: GemReference; slug: string; matchedLines: string[] }[]
  uniques: { item: UniqueReference; matchedLines: string[] }[]
  bases: { item: BaseReference; matchedLines: string[] }[]
  modifiers: ModifierReference[]
  augments: { augment: AugmentReference; matchedLines: string[] }[]
  passives: {
    id: string
    name: string
    icon: string
    ascendancy: string
    notable: boolean
    keystone: boolean
    matchedLines: string[]
  }[]
  atlasNodes: {
    id: string
    name: string
    icon: string
    subtree: string
    notable: boolean
    keystone: boolean
    matchedLines: string[]
  }[]
}

const UNUSED_RE = /\[DNT|UNUSED/i

export function slugifyKeyword(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

export function plainKeywordDefinition(definition: string) {
  return definition
    .replace(
      /\[([^|\]]+)(?:\|([^\]]+))?\]/g,
      (_, id: string, label?: string) => label || id
    )
    .replace(/\r\n/g, "\n")
}

export function extractDefinitionKeywordKeys(definition: string) {
  const keys = new Set<string>()
  for (const match of definition.matchAll(/\[([^|\]]+)(?:\|([^\]]+))?\]/g)) {
    const id = match[1].trim()
    if (id) keys.add(id)
  }
  return [...keys]
}

export function buildKeywordDirectory(
  data: Pick<KeywordData, "keywords">,
  index?: Pick<KeywordIndex, "aliases">
): KeywordDirectory {
  const raw: { key: string; term: string; definition: string }[] = []
  for (const [key, value] of Object.entries(data.keywords)) {
    if (!value?.term || !value.definition) continue
    if (UNUSED_RE.test(key) || UNUSED_RE.test(value.term)) continue
    raw.push({ key, term: value.term.trim(), definition: value.definition })
  }

  // Group by base term slug so duplicate terms get deterministic, collision-free slugs.
  const groups = new Map<string, typeof raw>()
  for (const item of raw) {
    const base = slugifyKeyword(item.term) || slugifyKeyword(item.key)
    const list = groups.get(base)
    if (list) list.push(item)
    else groups.set(base, [item])
  }

  const aliasesByKey = new Map<string, string[]>()
  if (index) {
    for (const [alias, key] of index.aliases.entries()) {
      const list = aliasesByKey.get(key)
      if (list) list.push(alias)
      else aliasesByKey.set(key, [alias])
    }
  }

  const entries: KeywordEntry[] = []
  const bySlug = new Map<string, KeywordEntry>()
  const byKey = new Map<string, KeywordEntry>()

  for (const [base, list] of groups.entries()) {
    list.sort((a, b) => a.key.length - b.key.length || a.key.localeCompare(b.key))
    for (let i = 0; i < list.length; i++) {
      const item = list[i]
      const slug =
        i === 0 && !bySlug.has(base)
          ? base
          : `${base}-${slugifyKeyword(item.key)}`
      const entry: KeywordEntry = {
        key: item.key,
        slug,
        term: item.term,
        definition: item.definition,
        plainDefinition: plainKeywordDefinition(item.definition),
        aliases: (aliasesByKey.get(item.key) ?? []).sort(),
      }
      entries.push(entry)
      bySlug.set(slug, entry)
      byKey.set(item.key, entry)
    }
  }

  entries.sort(
    (a, b) => a.term.localeCompare(b.term) || a.key.localeCompare(b.key)
  )
  return { entries, bySlug, byKey }
}

export function searchKeywords(entries: KeywordEntry[], query: string) {
  const needle = query.trim().toLowerCase()
  if (!needle) return entries
  const termStarts: KeywordEntry[] = []
  const termContains: KeywordEntry[] = []
  const aliasOrBody: KeywordEntry[] = []
  for (const entry of entries) {
    const term = entry.term.toLowerCase()
    if (term.startsWith(needle)) {
      termStarts.push(entry)
    } else if (term.includes(needle)) {
      termContains.push(entry)
    } else if (
      entry.key.toLowerCase().includes(needle) ||
      entry.aliases.some((alias) => alias.includes(needle)) ||
      entry.plainDefinition.toLowerCase().includes(needle)
    ) {
      aliasOrBody.push(entry)
    }
  }
  return [...termStarts, ...termContains, ...aliasOrBody]
}

function buildPrefilter(entry: KeywordEntry): RegExp {
  const terms = new Set<string>([entry.term, entry.key, ...entry.aliases])
  const parts = [...terms]
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  return parts.length ? new RegExp(`(?:${parts.join("|")})`, "i") : /(?!)/
}

function lineMatchesKeyword(
  line: string,
  targetKey: string,
  index: KeywordIndex,
  prefilter: RegExp
): boolean {
  if (!line || !prefilter.test(line)) return false
  // Explicit RePoE bracket links take priority when present.
  if (line.includes("[")) {
    for (const match of line.matchAll(/\[([^|\]]+)(?:\|([^\]]+))?\]/g)) {
      if (match[1] === targetKey) return true
    }
  }
  const plain = line.includes("[") ? plainKeywordDefinition(line) : line
  for (const match of plain.matchAll(index.pattern)) {
    const matched = match[0]
    if (index.aliases.get(matched.toLowerCase()) === targetKey) return true
  }
  return false
}

export function findKeywordConnections(
  entry: KeywordEntry,
  directory: KeywordDirectory,
  index: KeywordIndex,
  sources: KeywordConnectionSources
): KeywordConnections {
  const prefilter = buildPrefilter(entry)
  const seenRelated = new Set<string>([entry.key])
  const relatedKeywords: KeywordConnections["relatedKeywords"] = []

  // Outgoing: keywords explicitly linked inside this keyword's definition.
  for (const refKey of extractDefinitionKeywordKeys(entry.definition)) {
    if (seenRelated.has(refKey)) continue
    const target = directory.byKey.get(refKey)
    if (!target) continue
    seenRelated.add(refKey)
    relatedKeywords.push({ entry: target, direction: "referenced" })
  }
  // Incoming: other keywords whose definitions link to or mention this keyword.
  for (const other of directory.entries) {
    if (seenRelated.has(other.key)) continue
    if (
      extractDefinitionKeywordKeys(other.definition).includes(entry.key) ||
      lineMatchesKeyword(other.plainDefinition, entry.key, index, prefilter)
    ) {
      seenRelated.add(other.key)
      relatedKeywords.push({ entry: other, direction: "referencing" })
    }
  }

  // Gems
  const gems: KeywordConnections["gems"] = []
  if (sources.gems) {
    for (const gem of Object.values(sources.gems.gems)) {
      const matchedLines: string[] = []
      const sourceDesc = index.descriptions[gem.skillId]
      const descMatched = sourceDesc
        ? extractDefinitionKeywordKeys(sourceDesc).includes(entry.key)
        : Boolean(
            gem.description &&
              lineMatchesKeyword(gem.description, entry.key, index, prefilter)
          )
      if (descMatched && gem.description) matchedLines.push(gem.description)
      if (matchedLines.length > 0) {
        gems.push({ gem, slug: gemSlug(sources.gems, gem), matchedLines })
      }
    }
    gems.sort((a, b) => a.gem.name.localeCompare(b.gem.name))
  }

  // Uniques & Bases
  const uniques: KeywordConnections["uniques"] = []
  const bases: KeywordConnections["bases"] = []
  if (sources.items) {
    for (const item of Object.values(sources.items.items)) {
      if (item.kind === "unique") {
        const matchedLines = item.modifiers
          .map((mod) => mod.text)
          .filter((line) => lineMatchesKeyword(line, entry.key, index, prefilter))
        if (matchedLines.length > 0) {
          uniques.push({ item, matchedLines })
        }
      } else {
        const matchedLines = item.implicits.filter((line) =>
          lineMatchesKeyword(line, entry.key, index, prefilter)
        )
        if (matchedLines.length > 0) {
          bases.push({ item, matchedLines })
        }
      }
    }
    uniques.sort((a, b) => a.item.name.localeCompare(b.item.name))
    bases.sort((a, b) => a.item.name.localeCompare(b.item.name))
  }

  // Modifiers & Augments
  const modifiers: ModifierReference[] = []
  const augments: KeywordConnections["augments"] = []
  if (sources.modifiers) {
    const seenModText = new Set<string>()
    for (const mod of Object.values(sources.modifiers.mods)) {
      if (!lineMatchesKeyword(mod.text, entry.key, index, prefilter)) continue
      const dedupeKey = `${mod.domain}:${mod.affix}:${mod.source}:${mod.text}`
      if (seenModText.has(dedupeKey)) continue
      seenModText.add(dedupeKey)
      modifiers.push(mod)
    }
    modifiers.sort((a, b) => a.text.localeCompare(b.text))

    for (const augment of sources.modifiers.augments) {
      const matchedLines: string[] = []
      for (const effect of augment.effects) {
        for (const line of [...effect.text, ...effect.bonded]) {
          if (lineMatchesKeyword(line, entry.key, index, prefilter)) {
            matchedLines.push(`${effect.slot}: ${line}`)
          }
        }
      }
      if (matchedLines.length > 0) {
        augments.push({ augment, matchedLines })
      }
    }
    augments.sort((a, b) => a.augment.name.localeCompare(b.augment.name))
  }

  // Passive & Ascendancy nodes
  const passives: KeywordConnections["passives"] = []
  if (sources.passiveNodes) {
    const seen = new Set<string>()
    for (const node of sources.passiveNodes) {
      if (!node.name) continue
      const lines = [
        ...(node.stats ?? []),
        ...(node.options ?? []).flatMap((opt) => opt.stats ?? []),
      ]
      const matchedLines = lines.filter((line) =>
        lineMatchesKeyword(line, entry.key, index, prefilter)
      )
      if (matchedLines.length === 0) continue
      const dedupeKey = `${node.ascendancy ?? ""}:${node.name}:${matchedLines.join("|")}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      passives.push({
        id: node.id,
        name: node.name,
        icon: node.icon ?? "",
        ascendancy: node.ascendancy ?? "",
        notable: Boolean(node.notable),
        keystone: Boolean(node.keystone),
        matchedLines,
      })
    }
    passives.sort(
      (a, b) =>
        Number(b.keystone) - Number(a.keystone) ||
        Number(b.notable) - Number(a.notable) ||
        a.name.localeCompare(b.name)
    )
  }

  // Atlas nodes
  const atlasNodes: KeywordConnections["atlasNodes"] = []
  if (sources.atlasNodes) {
    for (const node of sources.atlasNodes) {
      if (!node.name) continue
      const lines = [
        ...(node.stats ?? []),
        ...(node.options ?? []).flatMap((opt) => opt.stats ?? []),
      ]
      const matchedLines = lines.filter((line) =>
        lineMatchesKeyword(line, entry.key, index, prefilter)
      )
      if (matchedLines.length === 0) continue
      atlasNodes.push({
        id: node.id,
        name: node.name,
        icon: node.icon ?? "",
        subtree: node.atlasSubtree ?? "",
        notable: Boolean(node.notable),
        keystone: Boolean(node.keystone),
        matchedLines,
      })
    }
    atlasNodes.sort(
      (a, b) =>
        Number(b.keystone) - Number(a.keystone) ||
        Number(b.notable) - Number(a.notable) ||
        a.name.localeCompare(b.name)
    )
  }

  return {
    relatedKeywords,
    gems,
    uniques,
    bases,
    modifiers,
    augments,
    passives,
    atlasNodes,
  }
}
