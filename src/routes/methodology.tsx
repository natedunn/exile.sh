import { dataAssetUrl } from "../../shared/data-assets"
import { pageShareImage } from "../lib/page-share"
import { shareMeta } from "../lib/share-meta"
import { filters, defaultFilters } from "../components/economy-page"
import type * as React from "react"
import { stripSearchParams, createFileRoute } from "@tanstack/react-router"
import {
  PageArt,
  PageBack,
  PageHeading,
  PageHeadingCopy,
  PageMeta,
  PageTitle,
} from "../components/ui/page-heading"
import {
  PageColumns,
  PageContents,
  PageMain,
  PageSidebar,
} from "../components/ui/page-layout"

export const Route = createFileRoute("/methodology")({
  validateSearch: (search) => filters.parse(search),
  search: {
    middlewares: [stripSearchParams<typeof defaultFilters>(defaultFilters)],
  },
  head: () =>
    shareMeta({
      title: "PoE2 Data Sources & Methodology",
      description:
        "Learn how exile.sh calculates Path of Exile 2 currency prices from GGG exchange data, and understand data sources, freshness and limitations.",
      path: "/methodology",
      image: pageShareImage("methodology"),
    }),
  component: Methodology,
})
/* Prose voices: muted body copy with dotted bronze links, serif headings. */
function P(props: React.ComponentProps<"p">) {
  return (
    <p
      className="mb-3 text-base leading-[1.75] text-ink-muted [&_a]:text-brand-ink [&_a]:underline [&_a]:decoration-dotted [&_a]:underline-offset-4 [&_a]:hover:text-brand max-sm:[&_a]:wrap-anywhere"
      {...props}
    />
  )
}
function H2(props: React.ComponentProps<"h2">) {
  return (
    <h2
      className="mt-12 mb-4 scroll-mt-6 border-t border-rule pt-10 font-display text-2xl leading-tight text-ink"
      {...props}
    />
  )
}

const contents = [
  { id: "where-the-numbers-come-from", label: "Where the numbers come from" },
  { id: "a-price-with-a-paper-trail", label: "A price with a paper trail" },
  { id: "trends-that-earn-their-place", label: "Trends that earn their place" },
  { id: "history-gaps-and-collection", label: "History, gaps, and collection" },
  {
    id: "shared-builds-and-exported-stats",
    label: "Shared builds and exported stats",
  },
  { id: "passive-trees-and-jewels", label: "Passive trees and jewels" },
  { id: "skill-and-support-gems", label: "Skill and support gems" },
  { id: "names-artwork-and-ownership", label: "Names, artwork, and ownership" },
  { id: "your-watchlist", label: "Your watchlist" },
]

function Methodology() {
  const search = Route.useSearch()
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHeading>
        <PageHeadingCopy>
          <PageTitle>Data &amp; methodology</PageTitle>
          <PageMeta>
            <span>Sources</span>
            <span>Freshness</span>
            <span>Limitations</span>
          </PageMeta>
        </PageHeadingCopy>
        <PageArt
          src="/art/divine-dither.png"
          width="352"
          height="352"
          className="max-h-48 opacity-30"
        />
      </PageHeading>
      <PageColumns layout="sidebar">
        <PageSidebar>
          <PageBack placement="sidebar" to="/economy" search={search}>
            Back to the economy
          </PageBack>
          <PageContents items={contents} />
        </PageSidebar>
        <PageMain>
          <article className="max-w-[70ch] [&>h2:first-of-type]:mt-10">
            <P>
              exile.sh explores the Path of Exile 2 Currency Exchange. Prices
              come from completed hourly digests published by Grinding Gear
              Games. They are historical averages, not live offers or guarantees
              of an executable price.
            </P>
            <P>
              Shared builds display snapshots exported from Path of Building for
              PoE2. The sections below explain the sources and limitations of
              both our economy data and build viewer.
            </P>
            <H2 id="where-the-numbers-come-from">
              Where the numbers come from
            </H2>
            <P>
              We use the documented{" "}
              <a href="https://www.pathofexile.com/developer/docs/reference#currency-exchange">
                GGG Currency Exchange API
              </a>
              . It reports activity by currency pair and league. Trades outside
              the exchange, equipment listings, and unique-item prices are not
              included. Only completed hours are available; timestamps use UTC
              and label the start of the source hour.
            </P>
            <H2 id="a-price-with-a-paper-trail">A price with a paper trail</H2>
            <P>
              For a direct Exalted market, the hourly price is traded Exalted
              units divided by traded item units. Zero-volume pairs have no
              executed price. If a direct market is unavailable, we use a
              same-hour path through Chaos or Divine. The item detail identifies
              this under Observation. When both paths exist, the one with more
              traded item units wins.
            </P>
            <P>
              Changing the displayed quote divides by that anchor’s price in the
              same hour. Missing anchor observations stay missing. This
              normalized estimate may differ from the direct pair rate shown in
              “Inside the market.” Volume means item units in the market used to
              calculate that price; it is not the whole exchange’s turnover. The
              Exalted base itself sums its traded units across pairs.
            </P>
            <P>
              Auto display chooses Exalted, Chaos, or Divine separately for each
              item, using the pair with the most traded item units in the latest
              completed hour. Ties prefer Exalted, then Chaos, then Divine.
              Inactive pairs and quotes without a usable conversion are
              excluded; without a qualifying pair, Auto falls back to Exalted.
              Prices retain the same normalized calculation described above.
              Changes and history use the selected quote; price sorting compares
              Exalted values even when displayed units differ.
            </P>
            <H2 id="trends-that-earn-their-place">
              Trends that earn their place
            </H2>
            <P>
              24-hour and 7-day changes compare two three-hour,
              item-volume-weighted average prices, separated by the stated
              period. Each window needs at least two observations. These are
              comparisons of smoothed historical windows, not changes from the
              last trade.
            </P>
            <P>
              Movers compare the selected 24-hour, 48-hour, 7-day, 30-day, or
              90-day period (months mean rolling 30 and 90 days), and
              additionally require at least 12 active hours in the last 24,
              activity in the latest published hour, and at least 1,000 Exalted
              of observed traded value in each comparison window. The liquidity
              threshold stays in Exalted when you change quote. Your selected
              quote currency is excluded from its own movers ranking. Thin
              markets can still be volatile.
            </P>
            <H2 id="history-gaps-and-collection">
              History, gaps, and collection
            </H2>
            <P>
              Hourly observations are stored in item-day buckets. Charts never
              carry a price across a missing hour. Longer views show
              volume-weighted UTC daily averages, and the current day can be
              partial. Sparklines contain eight six-hour weighted windows
              covering 48 hours. Incomplete imports are excluded from published
              chart data.
            </P>
            <P>
              This development release has a bounded initial backfill. Longer
              ranges display only the history actually collected; empty time is
              not reconstructed. Continuous collection is paused by default
              until the project’s free-tier usage is reviewed. The page shows
              the latest imported hour and warns when it is stale.
            </P>
            <P>
              Raw source digests are compressed and hashed for reproducibility.
              Automated cleanup retains eight days of source archives and 92
              days of hourly price history and completion records. Retention
              does not restore older observations that were never collected or
              have already expired.
            </P>
            <H2 id="shared-builds-and-exported-stats">
              Shared builds and exported stats
            </H2>
            <P>
              Build data comes from user-supplied Path of Building exports,
              pasted directly or imported from a pobb.in link. We decode the
              export to read equipment, skills, passive allocations,
              configuration, and saved statistics. This does not require access
              to a GGG account or character API. Published builds are public
              snapshots; the original export is retained for copying or
              downloading back into Path of Building.
            </P>
            <P>
              Statistics reflect the author’s active setup and configuration at
              export time, including any selected combat conditions. We do not
              run a calculation engine. Browsing another equipment, weapon,
              skill, or tree set does not recalculate the displayed stats.
              Missing statistics are not evidence of a zero value, and exported
              damage is not a guarantee of damage in play.
            </P>
            <H2 id="passive-trees-and-jewels">Passive trees and jewels</H2>
            <P>
              Passive-tree geometry, node descriptions, radius definitions, and
              tree artwork are sourced from a pinned revision of the
              community-maintained{" "}
              <a href="https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2">
                Path of Building for PoE2
              </a>
              . We keep versioned tree assets and select the map using the
              export’s saved tree version. Unavailable versions and unmapped
              nodes are reported rather than substituted with a current tree.
              Changes upstream under the same version label may still differ
              from our saved revision.
            </P>
            <P>
              Jewel overlays show supported radii and saved socket assignments.
              They do not simulate jewel effects: seeded Timeless
              transformations, conditional modifiers, and cross-jewel bonuses
              are not recalculated or folded into base-node descriptions. Some
              generated nodes or sockets cannot be mapped. The author’s exported
              summary stats remain unchanged.
            </P>
            <H2 id="skill-and-support-gems">Skill and support gems</H2>
            <P>
              Gem levels, quality, enabled state, and corruption come from the
              saved PoB export. Tooltip descriptions and tags use a pinned PoB
              reference snapshot, which may differ from older builds. They
              describe the base skill, not its calculated effect in your build.
            </P>
            <P>
              Numerical effects use PoB’s stat descriptions at the saved gem
              level, including its saved corruption level modifier. Quality
              contributions are listed separately. The gem details page also
              previews Gemling Legionnaire’s Advanced Thaumaturgy quality effect
              where the pinned source provides one; this conditional effect is
              not applied to Build Bin gems. Equipment and other passive bonuses
              are not applied. Values requiring actor-level interpolation are
              omitted and flagged as incomplete. These references load on demand
              and are cached separately for each skill.{" "}
              <a href={dataAssetUrl("/gems/effects-v1/source.json")}>
                Gem effects source manifest
              </a>
              .
            </P>
            <P>
              Gem icons are extracted from PoB’s official game-art atlas, with
              missing support icons sourced from RePoE’s{" "}
              <a href="https://repoe-fork.github.io/poe2/skill_gems.min.json">
                skill-gem export
              </a>
              . Artwork is served locally, loaded on demand, and cached using
              versioned paths and content hashes.{" "}
              <a href={dataAssetUrl("/gems/v1/source.json")}>
                Gem source manifest
              </a>
              . Unmatched gems retain their saved values and a fallback icon.
            </P>
            <P>
              Gem keyword explanations use the{" "}
              <a href="https://repoe-fork.github.io/poe2/keywords.min.json">
                RePoE PoE2 keyword export
              </a>
              , which is extracted from game data. Definitions and linked terms
              are frozen with the gem reference snapshot and reviewed before an
              update ships. RePoE is a community source, so updates may arrive
              after a game patch.
            </P>
            <H2 id="names-artwork-and-ownership">
              Names, artwork, and ownership
            </H2>
            <P>
              Item names, descriptions, category inputs, and artwork paths come
              from the community-maintained{" "}
              <a href="https://github.com/repoe-fork/repoe-fork">RePoE fork</a>,
              using its{" "}
              <a href="https://repoe-fork.github.io/poe2/base_items.min.json">
                PoE2 base-item export
              </a>
              . Categories are assigned by this project and may need
              corrections. Unknown items retain their metadata identity and a
              fallback icon.
            </P>
            <P>
              Build equipment also uses RePoE’s{" "}
              <a href="https://repoe-fork.github.io/poe2/uniques.min.json">
                unique-item export
              </a>{" "}
              and socketable metadata and artwork. Named uniques are matched to
              their unique artwork where available; other equipment uses its
              base-type artwork. Images illustrate the matched item type, not
              every property or visual variation of the exported item.
            </P>
            <P>
              We mirror equipment and socketable images locally and extract tree
              icons from the versioned PoB artwork files. Images are served from
              exile.sh and loaded as needed; detailed tree art loads when
              zooming in or inspecting a node. Versioned tree assets use
              long-lived cache headers, and tree image filenames include content
              hashes so unchanged files can be reused from cache. Source
              revisions and metadata hashes are recorded alongside our asset
              catalogues.
            </P>
            <P>
              The Lightning Arrow gem page uses the in-game skill preview shown
              on <a href="https://poe2db.tw/us/Lightning_Arrow">PoE2DB</a>.
              Other gem pages use their gem icons when a skill preview is
              unavailable.
            </P>
            <P>
              Path of Exile, its game data, and artwork belong to Grinding Gear
              Games. These assets are separate from the{" "}
              <a href="https://github.com/natedunn/exile.sh/blob/main/LICENSE">
                MIT license
              </a>{" "}
              for our original source code. This product isn’t affiliated with
              or endorsed by Grinding Gear Games in any way.
            </P>
            <P>
              Path of Building’s license notices are retained with our tree
              assets and are available in the{" "}
              <a href="/pob-trees/LICENSE-PoB.txt">PoB license file</a>.
              Attribution describes our sources; it does not imply that GGG’s
              game assets are covered by an open-source software license.
            </P>
            <H2 id="your-watchlist">Your watchlist</H2>
            <P>
              Without an account, favorites are saved in this browser’s local
              storage, and clearing browser storage removes them. Signed in,
              your watchlist is saved to your exile.sh account and follows you
              across devices. Favorites you starred in this browser before
              signing in are added to your account and cleared from local
              storage. We do not collect a game account or request GGG
              credentials.
            </P>
            <P>
              Found a problem?{" "}
              <a href="https://github.com/natedunn/exile.sh/issues">
                Open an issue
              </a>{" "}
              or contact{" "}
              <a href="mailto:hello@natedunn.net">hello@natedunn.net</a>.
            </P>
          </article>
        </PageMain>
      </PageColumns>
    </div>
  )
}
