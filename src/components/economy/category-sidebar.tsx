import { Gem, Star } from "lucide-react"
import { SidebarGroup, sidebarItem } from "@/components/ui/page-layout"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { HOUR } from "../../../shared/economy"
import type { ItemRow } from "../../../shared/economy"
import type { Filters } from "../../lib/economy-filters"
import { ago, utc } from "../../lib/format"
import { Icon } from "./icon"

export type CategoryOption = {
  category: string
  count: number
  mostTraded?: ItemRow
}

type Props = {
  f: Filters
  patch: (values: Partial<Filters>) => void
  options: CategoryOption[]
}

/* Phone widths: the category column folds into a select above the table. */
export function CategoryPicker({ f, patch, options }: Props) {
  const label = (category: string) => {
    const item = options.find(
      (option) => option.category === category
    )?.mostTraded
    return (
      <span className="inline-flex items-center gap-2">
        {category === "Watchlist" ? (
          <Star size={22} aria-hidden="true" />
        ) : item ? (
          <Icon key={item.id} id={item.id} size="sm" />
        ) : (
          <Gem size={22} aria-hidden="true" />
        )}
        {category}
      </span>
    )
  }
  const current = f.favorites ? "Watchlist" : f.category
  return (
    <Field className="hidden w-full max-lg:grid">
      <FieldLabel id="category-label">Category</FieldLabel>
      <Select
        value={current}
        onValueChange={(category) => {
          if (category)
            patch({
              favorites: category === "Watchlist",
              category: category === "Watchlist" ? "All currencies" : category,
            })
        }}
        items={["Watchlist", ...options.map((o) => o.category)].map(
          (category) => ({ label: category, value: category })
        )}
      >
        <SelectTrigger aria-labelledby="category-label" className="w-full">
          <SelectValue>{label(current)}</SelectValue>
        </SelectTrigger>
        <SelectContent className="min-w-max">
          <SelectItem value="Watchlist">{label("Watchlist")}</SelectItem>
          {options.map(({ category }) => (
            <SelectItem key={category} value={category}>
              {label(category)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

/* Categories as sidebar filters; the active one is pressed. */
export function CategoryGroup({
  f,
  patch,
  options,
  favoriteCount,
}: Props & { favoriteCount: number }) {
  return (
    <SidebarGroup label="Categories" data-testid="categories">
      <li>
        <button
          type="button"
          className={sidebarItem}
          aria-pressed={f.favorites}
          onClick={() => patch({ favorites: true, category: "All currencies" })}
        >
          <Star aria-hidden="true" />
          <span>Watchlist</span>
          <small>{favoriteCount}</small>
        </button>
      </li>
      {options.map(({ category, count, mostTraded }) => (
        <li key={category}>
          <button
            type="button"
            className={sidebarItem}
            aria-pressed={!f.favorites && f.category === category}
            onClick={() => patch({ category, favorites: false })}
          >
            {mostTraded ? (
              <Icon
                key={mostTraded.id}
                id={mostTraded.id}
                size="sm"
                className="shrink-0"
              />
            ) : (
              <Gem aria-hidden="true" />
            )}
            <span>{category}</span>
            <small>{count}</small>
          </button>
        </li>
      ))}
    </SidebarGroup>
  )
}

/* When the source hour was last fetched, relative to the end of that hour,
   which is when its trades were complete. Before hydration there is no
   clock, so show the hour itself. */
export function Freshness({
  hour,
  now,
  delayNotice,
}: {
  hour: number
  now: number
  delayNotice?: string
}) {
  return (
    <p className="grid gap-1 px-3 mono-label text-ink-muted max-lg:hidden">
      <span className="text-ink-faint">Last fetched</span>
      {!now ? (
        utc(hour)
      ) : delayNotice ? (
        <Tooltip>
          <TooltipTrigger
            delay={0}
            render={
              <button
                type="button"
                className="cursor-pointer justify-self-start border-0 bg-transparent p-0 mono-label text-brand-ink underline decoration-dotted underline-offset-4"
              />
            }
          >
            {ago((hour + HOUR) * 1000, now)}
          </TooltipTrigger>
          <TooltipContent side="bottom">{delayNotice}</TooltipContent>
        </Tooltip>
      ) : (
        ago((hour + HOUR) * 1000, now)
      )}
    </p>
  )
}
