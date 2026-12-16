import { createContext, useContext } from "react"
import type { ReactNode } from "react"
import { Popover, PopoverTrigger } from "./ui/popover"
import { InspectionTooltipContent } from "./tooltip-pins"
import { useInspectionTooltip } from "./use-inspection-tooltip"
import { PassiveNodeImage } from "./passive-node-image"
import { useGemCatalogue } from "../lib/use-gem-catalogue"
import { findGrantedSkill, grantedSkillPage } from "../../shared/gems"
import type { SkillSource } from "../../shared/gems"
import { grantedSkillName, triggeredSkillName } from "../../shared/item-tooltip"
import { GemKeywordText } from "./gem-keyword-text"
import {
  allocatedNodeName,
  AnointedNodeDetails,
  GrantedSkillDetails,
  useItemNodeReference,
} from "./item-reference-tooltip"

/** A line of text in which one name shows its details on hover. The name
 * is underlined inside the label; the rest reads as plain text. */
export function ReferenceTooltip({
  label,
  name,
  image,
  artworkLabel,
  children,
  passive = false,
}: {
  label: string
  name: string
  image?: string
  artworkLabel: string
  children: ReactNode
  passive?: boolean
}) {
  const inspection = useInspectionTooltip({ nested: true })
  return (
    <Popover {...inspection.popoverProps}>
      {passive ? (
        <PassiveNodeImage
          className="mr-2 inline-block size-6 shrink-0 border border-ink-muted object-contain align-middle in-data-[layout=bullets]:mr-0"
          src={image}
          alt={artworkLabel}
          width={24}
          height={24}
        />
      ) : (
        image && (
          <img
            className="mr-2 inline-block size-6 shrink-0 border border-ink-muted object-contain align-middle in-data-[layout=bullets]:mr-0"
            src={image}
            alt={artworkLabel}
            width={24}
            height={24}
          />
        )
      )}
      <span className="min-w-0">
        <GemKeywordText text={label.slice(0, label.lastIndexOf(name))} />
        <PopoverTrigger
          {...inspection.triggerProps}
          render={<span />}
          nativeButton={false}
          className="inline cursor-pointer border-0 bg-transparent p-0 text-inherit underline decoration-dotted underline-offset-3 focus-visible:outline focus-visible:outline-offset-3 focus-visible:outline-current"
          aria-label={`${name}. Show ${passive ? "passive" : "skill"} details`}
        >
          {name}
        </PopoverTrigger>
        <GemKeywordText
          text={label.slice(label.lastIndexOf(name) + name.length)}
        />
      </span>
      <InspectionTooltipContent
        data-tooltip-kind={passive ? "passive" : "skill"}
        {...inspection.contentProps}
        pinningEnabled={false}
        pinLabel={name}
        className={
          passive
            ? "[&>p]:mt-1.5 [&>p]:text-xs [&>p]:leading-normal [&>p]:text-ink-muted"
            : "[--inspection-width:330px] max-sm:[--inspection-padding:16px]"
        }
        side="right"
        align="start"
        sideOffset={14}
        collisionPadding={12}
        collisionAvoidance={{ side: "flip", align: "shift" }}
      >
        {children}
      </InspectionTooltipContent>
    </Popover>
  )
}

const SkillSourceContext = createContext<SkillSource | undefined>(undefined)

/** Names the item whose lines are shown, so a skill name several skills
 * share (Lightning Bolt, Parry) resolves to the one that item grants. */
export const SkillSourceProvider = SkillSourceContext.Provider

/** A line naming a skill: "Grants Skill: …" shows the skill with its art,
 * "Trigger … Skill on …" underlines the name inline. The name opens the
 * skill's details and links to its gem page. A trigger line whose skill
 * does not resolve stays plain text rather than promising details. */
export function SkillReference({ line }: { line: string }) {
  const granted = grantedSkillName(line)
  const skill = granted ?? triggeredSkillName(line)
  const source = useContext(SkillSourceContext)
  const catalogue = useGemCatalogue(Boolean(skill))
  if (!skill) return <GemKeywordText text={line} />
  const reference = findGrantedSkill(catalogue.data, skill, source)
  if (!granted && !reference) return <GemKeywordText text={line} />
  const page = grantedSkillPage(catalogue.data, skill, reference, source)
  return (
    <ReferenceTooltip
      label={line}
      name={skill}
      image={granted ? reference?.image : undefined}
      artworkLabel={`${skill} skill`}
    >
      <GrantedSkillDetails
        name={skill}
        line={line}
        reference={reference}
        page={page}
        catalogue={catalogue.data}
      />
    </ReferenceTooltip>
  )
}

/** An "Allocates" line whose passive name opens the node's details. */
export function PassiveReference({ line }: { line: string }) {
  const node = allocatedNodeName(line)
  const lookup = useItemNodeReference(node ? [node] : [])
  if (!node) return <span>{line}</span>
  const reference = lookup(node)
  return (
    <ReferenceTooltip
      label={line}
      name={node}
      image={reference.data?.image}
      artworkLabel={`${node} passive`}
      passive
    >
      <AnointedNodeDetails name={node} reference={reference} />
    </ReferenceTooltip>
  )
}

/** Whether a modifier line names a skill or passive worth a reference. */
export function hasReference(text: string) {
  return Boolean(grantedSkillName(text) || allocatedNodeName(text))
}

/** A modifier line: its skill or passive reference when it names one,
 * keyword-marked text otherwise. Use it wherever an item line is shown, so
 * a granted skill never reads as a keyword ("Herald" in Herald of Ash). */
export function ReferenceLine({ text }: { text: string }) {
  if (grantedSkillName(text) || triggeredSkillName(text))
    return <SkillReference line={text} />
  if (allocatedNodeName(text)) return <PassiveReference line={text} />
  return <GemKeywordText text={text} />
}
