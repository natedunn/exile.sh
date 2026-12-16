import { Fragment } from "react"
import { cn } from "cn"
import { EffectList } from "./effect-list"
import { GemKeywordText } from "./gem-keyword-text"
import { SkillReference } from "./reference-tooltip"
import type { TreeNode } from "../../shared/tree-render-model"
import { grantedSkillName } from "../../shared/item-tooltip"
import { displayLine } from "../../shared/tree-jewels"

/** One effect line. Interactive lines open a granted skill's details and
 * explain keywords; they need a popup the pointer can enter, such as a held
 * or pinned tree tooltip, and a `GemKeywordProvider` for the keywords. */
export function PassiveLine({
  line,
  interactive = false,
}: {
  line: string
  interactive?: boolean
}) {
  const text = displayLine(line)
  if (!interactive) return text
  if (grantedSkillName(text)) return <SkillReference line={text} />
  return <GemKeywordText text={text} />
}

export function PassiveLines({
  items,
  hideSingleMarker = true,
  interactive = false,
  className,
}: {
  items: string[]
  hideSingleMarker?: boolean
  interactive?: boolean
  className?: string
}) {
  if (!items.length) return null
  return (
    <EffectList
      data-slot="tree-lines"
      hideSingleMarker={hideSingleMarker}
      className={cn(
        "[&>li]:text-xs [&>li]:leading-[1.45] [&>li+li]:mt-0.75",
        className
      )}
    >
      {items.map((line, index) => (
        <li key={index}>
          <PassiveLine line={line} interactive={interactive} />
        </li>
      ))}
    </EffectList>
  )
}

/** An ascendancy choice is "Name\neffect\neffect"; other trees' choices are
 * effect lines only. */
function ChoiceOption({
  option,
  named,
  interactive,
}: {
  option: string
  named: boolean
  interactive: boolean
}) {
  const [first, ...rest] = option.split("\n")
  const lines = named ? rest : option.split("\n")
  return (
    <li className="whitespace-pre-line">
      {named && <span className="block font-medium text-brand">{first}</span>}
      {lines.map((line, index) => (
        <Fragment key={index}>
          {index > 0 && "\n"}
          <PassiveLine line={line} interactive={interactive} />
        </Fragment>
      ))}
    </li>
  )
}

export function PassiveNodeEffects({
  node,
  interactive = false,
}: {
  node: Pick<TreeNode, "stats" | "options"> &
    Partial<Pick<TreeNode, "ascendancy" | "ascendancyStart">>
  /** Link granted skills and keywords; see `PassiveLine`. */
  interactive?: boolean
}) {
  const options = node.options ?? []
  const named = Boolean(node.ascendancy)
  if (!node.stats.length && !options.length)
    return node.ascendancyStart ? (
      <p>Ascendancy starting point. It grants no effect of its own.</p>
    ) : null
  return (
    <>
      {options.length ? (
        <section className="[&_p]:mt-0 [&_p]:text-ink [&_p+p]:mt-0.75">
          {node.stats.map((line, index) => (
            <p key={index}>
              <PassiveLine line={line} interactive={interactive} />
              {index === node.stats.length - 1 && " (choose one):"}
            </p>
          ))}
          {!node.stats.length && <p>Choose one:</p>}
        </section>
      ) : (
        <PassiveLines items={node.stats} interactive={interactive} />
      )}
      {!!options.length && (
        <ol
          className="mt-2 list-decimal pl-4 font-display text-xs leading-[1.45] [&_li]:pl-1 [&_li+li]:mt-1.5 [&_li::marker]:text-brand"
          aria-label="Available options"
        >
          {options.map((option) => (
            <ChoiceOption
              key={option}
              option={option}
              named={named}
              interactive={interactive}
            />
          ))}
        </ol>
      )}
    </>
  )
}
