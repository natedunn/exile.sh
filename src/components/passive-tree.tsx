import { fetchDataAsset, dataReleaseKey } from "../../shared/data-assets"
import { PassiveNodeImage } from "./passive-node-image"
import { GemKeywordProvider } from "./gem-keyword-text"
import {
  PassiveLines as Lines,
  PassiveNodeEffects,
} from "./passive-node-effects"
import { TreePins } from "./tree-pins"
import {
  InspectionTooltipContent,
  TooltipPinScope,
  usePinnedTreeNodes,
} from "./tooltip-pins"
import type { TooltipPinOptions } from "./tooltip-pins"
import { TreeSettings } from "./tree-settings"
import { TreePaletteScope, TreePaletteSelect } from "./tree-palette"
import { TreeNodeSearch } from "./tree-node-search"
import type { TreeSearchOptions } from "./tree-search"
import {
  batchTreeDiscs,
  circleSubpath,
  nodePaintStyle,
  treePaintRuns,
} from "../../shared/tree-node-batches"
import type { NodePaintStyle } from "../../shared/tree-node-batches"
import { artRadius, nodeRadius } from "../../shared/tree-render-model"
import type { TreeData, TreeNode } from "../../shared/tree-render-model"
import { batchTreeConnections } from "../../shared/tree-connections"
import {
  containsTreeView,
  overlapsTreeRect,
  treeEdgeBounds,
  treeRenderRect,
  treeNodeRegions,
} from "../../shared/tree-visibility"
import type { TreeRect } from "../../shared/tree-visibility"
import ascendancyTrees from "../../shared/generated/ascendancy-trees.json"
import {
  centerAscendancy,
  CENTER_RADIUS,
  CENTER_ART_RADIUS,
} from "../../shared/tree-center-ascendancy"
import ascendancyBackgrounds from "../../shared/generated/ascendancy-backgrounds.json"
import unseenTreeNodes from "../../shared/generated/tree-unseen.json"
import { Checkbox } from "./ui/checkbox"
import { isTreeVersion } from "../../shared/tree-versions"
import {
  entwinedRealities,
  radiusBenefits,
  treeJewels,
} from "../../shared/tree-jewels"
import type { EntwinedRealities, TreeJewel } from "../../shared/tree-jewels"
import type { BuildSnapshot } from "../../shared/pob"
import { treeAttributes } from "../../shared/tree-attributes"
import type { AttributeOverrides } from "../../shared/tree-attributes"
import { describeEquipment } from "../../shared/equipment"
import { useQuery } from "@tanstack/react-query"
import type { ComponentProps, CSSProperties, ReactNode } from "react"
import {
  Fragment,
  memo,
  useCallback,
  useId,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { constrainTreeCamera, treeViewport } from "../../shared/tree-camera"
import type { TreeCamera } from "../../shared/tree-camera"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  PopoverDescription,
} from "./ui/popover"
import { Button } from "./ui/button"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog"
import { Info, Minus, Plus, Radius, RotateCcw } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select"
import { Field, FieldLabel } from "./ui/field"
import { EmptyState, emptyStateVariants } from "./ui/empty-state"
import { Note } from "./ui/note"
import { buildSectionAsideClass, buildSectionMainClass } from "./build/section"
import { cn } from "cn"

// Which weapon set a passive belongs to, or 0 when it applies to all sets.
type WeaponSet = 0 | 1 | 2 | 3
type WeaponSets = Map<string, WeaponSet>
const weaponColor = (set: WeaponSet) =>
  set ? `var(--color-weapon-${set})` : "var(--color-tree-allocated)"
const Connections = memo(function Connections({
  edges,
  selected,
  weaponSets,
  sourceNodes,
}: {
  sourceNodes: TreeNode[]
  edges: TreeData["edges"]
  selected: Set<string>
  weaponSets: WeaponSets
}) {
  // Camera visibility changes do not alter the full-tree Unseen Paths lookup.
  const unseenIds = useMemo(
    () =>
      new Set(
        sourceNodes.filter((node) => node.unseenPaths).map((node) => node.id)
      ),
    [sourceNodes]
  )
  const batches = useMemo(
    () => batchTreeConnections(edges, selected, weaponSets, unseenIds),
    [edges, selected, weaponSets, unseenIds]
  )
  const unallocated = batches.filter(
    (batch) => batch.style === "unallocated" || batch.style === "unseen"
  )
  const allocated = batches.filter(
    (batch) => batch.style !== "unallocated" && batch.style !== "unseen"
  )
  return (
    <>
      <g fill="none" strokeLinecap="round" pointerEvents="none">
        {unallocated.map((batch) => (
          <path
            key={batch.style}
            d={batch.path}
            data-connection-style={batch.style}
            data-connection-count={batch.count}
            data-unseen-path={batch.style === "unseen" || undefined}
            stroke={
              batch.style === "unseen"
                ? "var(--color-tree-unseen-path)"
                : "var(--color-tree-unallocated-path)"
            }
            strokeWidth={12}
          />
        ))}
      </g>
      {/* Allocated paths: a subdued core over two soft glow passes so the
          edges fade out. Group opacity keeps overlaps at joints from stacking. */}
      {[
        { width: 44, opacity: 0.07 },
        { width: 26, opacity: 0.14 },
        { width: 11, opacity: 0.72 },
      ].map((layer) => (
        <g
          key={layer.width}
          fill="none"
          strokeWidth={layer.width}
          strokeLinecap="round"
          opacity={layer.opacity}
          pointerEvents="none"
        >
          {allocated.map((batch) => (
            <path
              key={batch.style}
              d={batch.path}
              data-connection-style={batch.style}
              data-connection-count={batch.count}
              stroke={weaponColor(
                batch.style === "weapon-1"
                  ? 1
                  : batch.style === "weapon-2"
                    ? 2
                    : batch.style === "weapon-3"
                      ? 3
                      : 0
              )}
            />
          ))}
        </g>
      ))}
    </>
  )
})

const paintColor = (style: NodePaintStyle) =>
  style === "unallocated"
    ? "var(--color-brand-deep)"
    : style === "unseen"
      ? "var(--color-tree-unseen)"
      : weaponColor(
          style === "weapon-1"
            ? 1
            : style === "weapon-2"
              ? 2
              : style === "weapon-3"
                ? 3
                : 0
        )
const isAllocatedPaint = (style: NodePaintStyle) =>
  style !== "unallocated" && style !== "unseen"

// Fixed region arrays let React retain every region that remains visible.
const NodeRegion = memo(function NodeRegion({
  id,
  nodes,
  selected,
  weaponSets,
  strokeScale,
}: {
  id: string
  nodes: TreeNode[]
  selected: Set<string>
  weaponSets: WeaponSets
  strokeScale: number
}) {
  const visible = nodes.filter((n) => !n.start)
  const runs = treePaintRuns(visible, (n) => ({
    x: n.x,
    y: n.y,
    r: nodeRadius(n) + (selected.has(n.id) ? 9 + 0.625 * strokeScale : 0),
  }))
  return (
    <g data-tree-region={id}>
      {runs.map((run, index) => {
        const fills = batchTreeDiscs(
          run.map((n) => ({
            x: n.x,
            y: n.y,
            r: nodeRadius(n),
            style: nodePaintStyle(n, selected, weaponSets),
          }))
        )
        const rings = batchTreeDiscs(
          run
            .filter((n) => selected.has(n.id))
            .map((n) => ({
              x: n.x,
              y: n.y,
              r: nodeRadius(n) + 9,
              style: nodePaintStyle(n, selected, weaponSets),
            }))
        )
        return (
          <Fragment key={index}>
            {fills.map((batch) => (
              <path
                key={"fill-" + batch.style}
                data-node-fill={batch.style}
                data-disc-count={batch.count}
                d={batch.path}
                fill={paintColor(batch.style)}
                fillOpacity={isAllocatedPaint(batch.style) ? 1 : 0.55}
                pointerEvents="none"
              />
            ))}
            {rings.map((batch) => (
              <path
                key={"ring-" + batch.style}
                data-node-ring={batch.style}
                data-disc-count={batch.count}
                d={batch.path}
                fill="none"
                stroke={
                  batch.style === "allocated"
                    ? "var(--color-tree-allocated-ring)"
                    : paintColor(batch.style)
                }
                strokeOpacity={0.85}
                strokeWidth={1.25}
                strokeDasharray="1 2.5"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            ))}
          </Fragment>
        )
      })}
      {visible.map((n) => (
        <circle
          key={n.id}
          data-node={n.id}
          data-unseen-path={n.unseenPaths || undefined}
          data-weapon-set={weaponSets.get(n.id) || undefined}
          cx={n.x}
          cy={n.y}
          r={nodeRadius(n)}
          fill="transparent"
          stroke="transparent"
          strokeWidth={100}
        />
      ))}
    </g>
  )
})

// Hover and tooltip state must not reconcile the visible artwork layer.
const Artwork = memo(function Artwork({
  id,
  nodes,
  artwork,
  socketed,
  allocated,
  weaponSets,
  clipId,
  strokeScale,
}: {
  id: string
  nodes: TreeNode[]
  artwork: Record<string, string>
  socketed: Map<string, TreeJewel>
  allocated: Set<string>
  weaponSets: WeaponSets
  clipId: string
  strokeScale: number
}) {
  const discs = nodes
    .filter((n) => !n.start && (artwork[n.icon] || socketed.has(n.id)))
    .map((n) => {
      const jewel = socketed.get(n.id)
      return {
        node: n,
        x: n.x,
        y: n.y,
        r: artRadius(n, !!jewel),
        style: nodePaintStyle(n, allocated, weaponSets),
        image: jewel
          ? describeEquipment(jewel.item).artwork?.image || artwork[n.icon]
          : artwork[n.icon],
      }
    })
  const runs = treePaintRuns(discs, (disc) => ({
    ...disc,
    r: disc.r + (allocated.has(disc.node.id) ? 1 : 0.5) * strokeScale,
  }))
  return (
    <g data-tree-art-region={id} pointerEvents="none">
      {runs.map((run, index) => (
        <Fragment key={index}>
          <path
            data-art-background=""
            data-disc-count={run.length}
            d={run.map(circleSubpath).join(" ")}
            fill="var(--color-paper)"
          />
          {run.map(
            ({ node, x, y, r, image }) =>
              image && (
                <image
                  key={node.id}
                  href={image}
                  data-allocated={allocated.has(node.id)}
                  opacity={allocated.has(node.id) ? 1 : 0.6}
                  clipPath={"url(#" + clipId + ")"}
                  x={x - r}
                  y={y - r}
                  width={r * 2}
                  height={r * 2}
                />
              )
          )}
          {batchTreeDiscs(run).map((batch) => (
            <path
              key={batch.style}
              data-art-border={batch.style}
              data-disc-count={batch.count}
              d={batch.path}
              fill="none"
              stroke={paintColor(batch.style)}
              strokeOpacity={batch.style === "unallocated" ? 0.4 : 1}
              strokeWidth={isAllocatedPaint(batch.style) ? 2 : 1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </Fragment>
      ))}
    </g>
  )
})

/* Crossing the artwork zoom mounts thousands of images. Mounting the regions
   nearest the camera first, a few per frame, spreads that across frames;
   progress re-renders only this layer, and mounted regions stay memoized. */
const ARTWORK_REGIONS_PER_FRAME = 4
function ArtworkLayer({
  regions,
  centerX,
  centerY,
  ...artwork
}: Omit<ComponentProps<typeof Artwork>, "id" | "nodes"> & {
  regions: { id: string; nodes: TreeNode[]; bounds: TreeRect }[]
  centerX: number
  centerY: number
}) {
  const [mounted, setMounted] = useState<ReadonlySet<string>>(new Set())
  const pending = useMemo(
    () => regions.filter((region) => !mounted.has(region.id)),
    [regions, mounted]
  )
  useEffect(() => {
    if (!pending.length) return
    const frame = requestAnimationFrame(() => {
      const distance = ({ bounds }: (typeof pending)[number]) =>
        Math.hypot(
          (bounds.minX + bounds.maxX) / 2 - centerX,
          (bounds.minY + bounds.maxY) / 2 - centerY
        )
      const next = [...pending]
        .sort((a, b) => distance(a) - distance(b))
        .slice(0, ARTWORK_REGIONS_PER_FRAME)
      setMounted(
        (current) => new Set([...current, ...next.map((region) => region.id)])
      )
    })
    return () => cancelAnimationFrame(frame)
  }, [pending, centerX, centerY])
  return regions
    .filter((region) => mounted.has(region.id))
    .map((region) => (
      <Artwork
        key={region.id}
        id={region.id}
        nodes={region.nodes}
        {...artwork}
      />
    ))
}

const SearchHighlights = memo(function SearchHighlights({
  nodes,
  matches,
  showArt,
  socketed,
}: {
  nodes: TreeNode[]
  matches: Set<string>
  showArt: boolean
  socketed: Map<string, TreeJewel>
}) {
  const found = nodes.filter((node) => matches.has(node.id))
  if (!found.length) return null
  const path = found
    .map((node) =>
      circleSubpath({
        x: node.x,
        y: node.y,
        r:
          (showArt
            ? artRadius(node, socketed.has(node.id))
            : socketed.has(node.id)
              ? 55
              : nodeRadius(node)) + 12,
      })
    )
    .join(" ")
  return (
    <g
      pointerEvents="none"
      fill="none"
      className="animate-pulse motion-reduce:animate-none"
      data-search-match-count={found.length}
      stroke="color-mix(in oklch, var(--color-brand) 18%, white)"
      aria-hidden="true"
    >
      {[
        { width: 14, opacity: 0.12 },
        { width: 8, opacity: 0.3 },
        { width: 2, opacity: 1 },
      ].map((layer) => (
        <path
          key={layer.width}
          d={path}
          strokeWidth={layer.width}
          strokeOpacity={layer.opacity}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  )
})

type TreeMapProps = ComponentProps<typeof TreeMapRenderer> & {
  /** Embed this ascendancy without exposing a selector or using device preferences. */
  defaultAscendancy?: string
  /** Keep this tree's own pin limit inside a page that allows fewer. */
  isolatedPins?: boolean
}

function TreeMap({ defaultAscendancy, isolatedPins, ...props }: TreeMapProps) {
  return (
    <TooltipPinScope
      pinningEnabled={props.pinningEnabled}
      maxPinnedTooltips={props.maxPinnedTooltips ?? 5}
      resetKey={`${props.version}:${props.label}`}
      isolated={isolatedPins}
    >
      {defaultAscendancy ? (
        <TreeMapWithAscendancy
          {...props}
          defaultAscendancy={defaultAscendancy}
        />
      ) : (
        <TreeMapRenderer {...props} />
      )}
    </TooltipPinScope>
  )
}

function TreeMapWithAscendancy({ defaultAscendancy, ...props }: TreeMapProps) {
  const choices = isTreeVersion(props.version)
    ? ascendancyTrees[props.version]
    : []
  const choice = choices.find((entry) => entry.value === defaultAscendancy)
  const tree = useQuery({
    queryKey: [dataReleaseKey, "ascendancy-tree-v1", choice?.data],
    enabled: Boolean(choice),
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(choice!.data)
      if (!response.ok) throw new Error("Ascendancy data unavailable")
      return (await response.json()) as TreeData
    },
  })
  const art = useQuery({
    queryKey: [dataReleaseKey, "tree-art", choice?.art],
    enabled: Boolean(choice),
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(choice!.art)
      if (!response.ok) throw new Error("Ascendancy artwork unavailable")
      return (await response.json()) as Record<string, string>
    },
  })
  const background =
    isTreeVersion(props.version) && choice
      ? (
          ascendancyBackgrounds.versions[props.version] as Record<
            string,
            | {
                image: string
                x: number
                y: number
                width: number
                height: number
              }
            | undefined
          >
        )[choice.value]
      : undefined
  const centered = useMemo(
    () => (tree.data ? centerAscendancy(tree.data, background) : undefined),
    [tree.data, background]
  )
  const data = useMemo(
    () =>
      centered
        ? {
            nodes: [...props.data.nodes, ...centered.nodes],
            edges: [...props.data.edges, ...centered.edges],
          }
        : props.data,
    [props.data, centered]
  )
  const allocations = useMemo(() => {
    const selected = new Set(props.nodes)
    return [
      ...props.nodes,
      ...(centered?.nodes
        .filter((node) => node.baseId && selected.has(node.baseId))
        .map((node) => node.id) ?? []),
    ]
  }, [props.nodes, centered])
  const weaponSets = useMemo(() => {
    const sets = new Map(props.weaponSets)
    for (const node of centered?.nodes ?? []) {
      const set = node.baseId ? props.weaponSets.get(node.baseId) : undefined
      if (set) sets.set(node.id, set)
    }
    return sets
  }, [props.weaponSets, centered])
  return (
    <TreeMapRenderer
      {...props}
      data={data}
      nodes={allocations}
      weaponSets={weaponSets}
      centerCircle={Boolean(choice)}
      centerBackground={centered ? background?.image : undefined}
      extraArtwork={art.data}
    />
  )
}

function PassiveHeading({
  node,
  image,
  name = node.name,
  allocated,
  weaponSet = 0,
  inline = false,
}: {
  node: TreeNode
  image?: string
  name?: string
  allocated: boolean
  weaponSet?: WeaponSet
  inline?: boolean
}) {
  return (
    <div className="flex items-center gap-3 not-last:mb-2 not-last:border-b not-last:border-rule-strong not-last:pb-3 [&>img]:h-12 [&>img]:basis-12 [&>img]:border [&>img]:border-rule [&>img]:bg-paper">
      <PassiveNodeImage src={image} width={48} height={48} loading="lazy" />
      <div className="min-w-0 flex-1">
        {inline ? <h4>{name}</h4> : <PopoverTitle>{name}</PopoverTitle>}
        <p
          data-slot="tree-status"
          className="mt-1.25 font-mono text-label text-ink-faint data-[allocated=true]:text-brand data-[allocated=true]:opacity-70"
          data-allocated={allocated}
        >
          {allocated ? "Allocated" : "Unallocated"}
          {node.unseenPaths && (
            <>
              {" "}
              · <span className="text-tree-unseen">Paths Not Taken</span>
            </>
          )}
          {weaponSet ? " · Weapon set " + weaponSet : ""}
        </p>
      </div>
    </div>
  )
}

function TreeMapRenderer({
  data,
  frameNodes = data.nodes,
  artworkUrl,
  overlayControls = false,
  nodes,
  label,
  version,
  jewels,
  entwined,
  weaponSets,
  panel,
  showPaletteSelector = true,
  centerCircle = false,
  centerBackground,
  extraArtwork,
  mode = "interactive",
  treeType = "passive",
  searchable = true,
  searchHotkey = true,
  showSearchResults = true,
  pinningEnabled = true,
  initialNodeId,
  initialQuery,
  onQuerySync,
  onSelectNode,
}: TreeSearchOptions &
  TooltipPinOptions & {
    treeType?: TreeType
    mode?: "interactive" | "preview" | "ascendancy"
    /** Stable full geometry for camera bounds, independent of visibility filters. */
    frameNodes?: TreeNode[]
    artworkUrl?: string
    overlayControls?: boolean
    jewels: TreeJewel[]
    /** Passives placed off-tree through Entwined Realities, and their keystones. */
    entwined?: EntwinedRealities
    data: TreeData
    nodes: string[]
    label: string
    version: string
    weaponSets: WeaponSets
    panel?: ReactNode
    showPaletteSelector?: boolean
    centerCircle?: boolean
    centerBackground?: string
    extraArtwork?: Record<string, string>
  }) {
  const [searchResults, setSearchResults] = useState<TreeNode[]>([])
  const searchIds = useMemo(
    () => new Set(searchable ? searchResults.map((node) => node.id) : []),
    [searchResults, searchable]
  )
  const selected = useMemo(() => new Set(nodes), [nodes])
  const weaponSetOf = (id: string): WeaponSet => weaponSets.get(id) ?? 0
  const hasWeaponSets = [...weaponSets.keys()].some((id) => selected.has(id))
  const allocatedArtwork = useMemo(
    () => new Set([...nodes, ...jewels.flatMap((jewel) => jewel.grants)]),
    [nodes, jewels]
  )
  const all = useMemo(() => new Map(data.nodes.map((n) => [n.id, n])), [data])
  const [aspect, setAspect] = useState(1)
  const isAscendancyTree = useMemo(
    () =>
      data.nodes.length > 0 &&
      data.nodes.every((node) => Boolean(node.ascendancy)),
    [data.nodes]
  )
  const ascendancyBackground =
    isAscendancyTree && isTreeVersion(version)
      ? (
          ascendancyBackgrounds.versions[version] as Record<
            string,
            {
              image: string
              x: number
              y: number
              width: number
              height: number
            }
          >
        )[data.nodes[0].ascendancy]
      : undefined
  const bounds = useMemo(() => {
    const allocated = frameNodes.filter((n) => selected.has(n.id))
    const fitted =
      mode === "preview" && allocated.length ? allocated : frameNodes
    const xs = fitted.map((n) => n.x),
      ys = fitted.map((n) => n.y)
    if (ascendancyBackground) {
      xs.push(
        ascendancyBackground.x - ascendancyBackground.width / 2,
        ascendancyBackground.x + ascendancyBackground.width / 2
      )
      ys.push(
        ascendancyBackground.y - ascendancyBackground.height / 2,
        ascendancyBackground.y + ascendancyBackground.height / 2
      )
    }
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys)
    return {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      // Small ascendancy trees fit the actual viewport, with room for icon edges.
      size: isAscendancyTree
        ? Math.max(
            (maxX - minX + 240) / Math.max(1, aspect),
            (maxY - minY + 240) / Math.max(1, 1 / aspect)
          )
        : Math.max(maxX - minX, maxY - minY) + 700,
    }
  }, [
    frameNodes,
    mode,
    selected,
    isAscendancyTree,
    aspect,
    ascendancyBackground,
  ])
  const [pixelWidth, setPixelWidth] = useState(0)
  const [camera, setCameraState] = useState({ ...bounds, zoom: 1 })
  const cameraRef = useRef(camera)
  const constraintNodes = useMemo(
    () => frameNodes.filter((node) => !node.start),
    [frameNodes]
  )
  const setCamera = useCallback(
    (next: TreeCamera | ((current: TreeCamera) => TreeCamera)) => {
      const value = constrainTreeCamera(
        typeof next === "function" ? next(cameraRef.current) : next,
        bounds,
        aspect,
        constraintNodes
      )
      cameraRef.current = value
      setCameraState(value)
    },
    [bounds, aspect, constraintNodes]
  )
  const renderView = treeViewport(bounds.size / camera.zoom, aspect)
  const renderRect = useMemo(
    () =>
      treeRenderRect(camera.x, camera.y, renderView.width, renderView.height),
    [camera.x, camera.y, renderView.width, renderView.height]
  )
  const renderRectRef = useRef(renderRect)
  renderRectRef.current = renderRect
  const committedCamera = useRef(camera)
  committedCamera.current = camera
  const edgeBounds = useMemo(
    () => data.edges.map((edge) => treeEdgeBounds(edge.path)),
    [data.edges]
  )
  const pinnedNodes = usePinnedTreeNodes()
  const pinnedIds = useMemo(
    () => new Set(pinnedNodes.map((item) => item.id)),
    [pinnedNodes]
  )
  const [inspect, setInspect] = useState<string | null>(null)
  const [held, setHeld] = useState(false)
  const [touchInspect, setTouchInspect] = useState(false)
  const [attention, setAttention] = useState<{
    token: number
    glowing: boolean
  } | null>(null)
  const highlightedIds = useMemo(() => {
    if (!attention || !inspect) return searchIds
    return new Set([...searchIds, inspect])
  }, [searchIds, attention, inspect])
  const attentionSequence = useRef(0)
  const attentionToken = attention?.token
  useEffect(() => {
    if (attentionToken === undefined) return
    const timer = window.setTimeout(
      () =>
        setAttention((current) =>
          current?.token === attentionToken
            ? { ...current, glowing: false }
            : current
        ),
      3000
    )
    const dismiss = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === "Alt") return
      if (
        event.target instanceof Element &&
        event.target.closest('[data-search-callout="true"]')
      )
        return
      setAttention(null)
      setInspect(null)
      setHeld(false)
    }
    for (const type of [
      "pointerdown",
      "wheel",
      "keydown",
      "touchmove",
      "scroll",
    ])
      document.addEventListener(type, dismiss, true)
    return () => {
      clearTimeout(timer)
      for (const type of [
        "pointerdown",
        "wheel",
        "keydown",
        "touchmove",
        "scroll",
      ])
        document.removeEventListener(type, dismiss, true)
    }
  }, [attentionToken])
  // Build regions only when the source data changes; camera changes select
  // existing arrays so retained node/artwork components can skip reconciliation.
  const regions = useMemo(() => treeNodeRegions(data.nodes), [data.nodes])
  const cull = mode === "interactive" && camera.zoom > 1
  const visibleRegions = useMemo(
    () =>
      cull
        ? regions.filter((region) =>
            overlapsTreeRect(region.bounds, renderRect)
          )
        : regions,
    [regions, cull, renderRect]
  )
  // Connections remain whole subpaths in global style batches. Their own
  // bounds include arcs crossing the viewport with both endpoints offscreen.
  const visibleEdges = useMemo(
    () =>
      cull
        ? data.edges.filter((_, index) =>
            overlapsTreeRect(edgeBounds[index], renderRect)
          )
        : data.edges,
    [data.edges, cull, renderRect, edgeBounds]
  )
  const visibleNodes = useMemo(
    () => visibleRegions.flatMap((region) => region.nodes),
    [visibleRegions]
  )
  const clipId = useId()
  const screenId = useId()
  const ascendancyShadeId = useId()
  const svg = useRef<SVGSVGElement>(null)
  const inspectionAnchor = useRef<SVGCircleElement>(null)
  useEffect(() => {
    const element = svg.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width && height) {
        setAspect(width / height)
        setPixelWidth(width)
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    setCamera((current) => current)
  }, [setCamera])
  const hideHover = () => {
    if (!held && !attention) setInspect(null)
  }
  useEffect(() => {
    const hold = (event: KeyboardEvent) => {
      if (
        event.key === "Alt" &&
        !(
          event.target instanceof Element &&
          event.target.closest('input, textarea, [contenteditable="true"]')
        )
      ) {
        event.preventDefault()
        setHeld(true)
      }
    }
    const release = (event: KeyboardEvent) => {
      if (event.key === "Alt") {
        setHeld(false)
        if (!attention) setInspect(null)
      }
    }
    const blur = () => {
      setHeld(false)
      setAttention(null)
      setInspect(null)
      drag.current = null
      pointers.current.clear()
    }
    window.addEventListener("keydown", hold)
    window.addEventListener("keyup", release)
    window.addEventListener("blur", blur)
    return () => {
      window.removeEventListener("keydown", hold)
      window.removeEventListener("keyup", release)
      window.removeEventListener("blur", blur)
    }
  }, [attention])
  // Static trees are small enough to show artwork from the initial zoom.
  const artworkZoomThreshold = treeType in staticTrees ? 1 : 3
  const artwork = useQuery({
    queryKey: artworkUrl
      ? [dataReleaseKey, "tree-art", artworkUrl]
      : [dataReleaseKey, "tree-art-v2", version],
    enabled:
      isAscendancyTree ||
      mode === "ascendancy" ||
      camera.zoom >= artworkZoomThreshold ||
      inspect !== null ||
      (searchable && showSearchResults && searchResults.length > 0),
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(
        artworkUrl ?? "/pob-trees/art-v2/" + version + ".json"
      )
      if (!response.ok) throw new Error("Tree artwork unavailable")
      return (await response.json()) as Record<string, string>
    },
  })
  const combinedArtwork = useMemo(
    () => (artwork.data ? { ...artwork.data, ...extraArtwork } : undefined),
    [artwork.data, extraArtwork]
  )
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const panFrame = useRef<number | null>(null)
  const panDelta = useRef({ x: 0, y: 0 })
  const dragRect = useRef({ width: 1, height: 1 })
  const writeViewBox = (
    next: TreeCamera,
    extent: { width: number; height: number }
  ) =>
    svg.current?.setAttribute(
      "viewBox",
      [
        next.x - extent.width / 2,
        next.y - extent.height / 2,
        extent.width,
        extent.height,
      ].join(" ")
    )
  const flushPan = () => {
    if (panFrame.current !== null) cancelAnimationFrame(panFrame.current)
    panFrame.current = null
    const delta = panDelta.current
    panDelta.current = { x: 0, y: 0 }
    if (!delta.x && !delta.y) return
    const current = cameraRef.current
    const extent = treeViewport(bounds.size / current.zoom, aspect)
    const next = constrainTreeCamera(
      {
        ...current,
        x: current.x - (delta.x * extent.width) / dragRect.current.width,
        y: current.y - (delta.y * extent.height) / dragRect.current.height,
      },
      bounds,
      aspect,
      constraintNodes
    )
    cameraRef.current = next
    writeViewBox(next, extent)
    if (
      !containsTreeView(
        renderRectRef.current,
        next.x,
        next.y,
        extent.width,
        extent.height
      )
    )
      setCameraState(next)
  }
  const finishPan = () => {
    flushPan()
    setCameraState(cameraRef.current)
  }
  // Wheel and pinch zoom batch like panning: one viewBox write per frame, with
  // a React commit only when the view outgrows the rendered buffer, crosses a
  // zoom-dependent rendering step, or the gesture settles.
  const zoomFrame = useRef<number | null>(null)
  const zoomSettle = useRef<number | undefined>(undefined)
  const zoomLabel = useRef<HTMLSpanElement>(null)
  const screenPattern = useRef<SVGPatternElement>(null)
  // Halftone cell of 6 screen pixels, expressed in tree units for a view.
  const screenCell = (viewWidth: number) =>
    pixelWidth ? (viewWidth / pixelWidth) * 6 : 1
  // Mirrors the pattern markup so the halftone keeps its screen size between
  // zoom commits; React rewrites the same attributes when it next commits.
  const writeScreenCell = (cell: number) => {
    const pattern = screenPattern.current
    if (!pattern) return
    for (const element of [pattern, pattern.querySelector("rect")]) {
      element?.setAttribute("width", String(cell))
      element?.setAttribute("height", String(cell))
    }
    const dot = pattern.querySelector("circle")
    dot?.setAttribute("cx", String(cell / 2))
    dot?.setAttribute("cy", String(cell / 2))
    dot?.setAttribute("r", String(cell * 0.22))
  }
  const zoomSteps = (zoom: number) =>
    [zoom > 1, zoom >= artworkZoomThreshold].join()
  const flushZoom = () => {
    zoomFrame.current = null
    const next = cameraRef.current
    const extent = treeViewport(bounds.size / next.zoom, aspect)
    writeViewBox(next, extent)
    writeScreenCell(screenCell(extent.width))
    // React owns this text node and overwrites it on the next commit.
    const zoomText = zoomLabel.current?.firstChild
    if (zoomText) zoomText.nodeValue = next.zoom.toFixed(1) + "×"
    if (
      !containsTreeView(
        renderRectRef.current,
        next.x,
        next.y,
        extent.width,
        extent.height
      ) ||
      zoomSteps(next.zoom) !== zoomSteps(committedCamera.current.zoom)
    )
      setCameraState(next)
    clearTimeout(zoomSettle.current)
    zoomSettle.current = window.setTimeout(
      () => setCameraState(cameraRef.current),
      150
    )
  }
  const scheduleZoom = (next: TreeCamera) => {
    cameraRef.current = constrainTreeCamera(
      next,
      bounds,
      aspect,
      constraintNodes
    )
    zoomFrame.current ??= requestAnimationFrame(flushZoom)
  }
  const scheduleZoomRef = useRef(scheduleZoom)
  scheduleZoomRef.current = scheduleZoom
  useEffect(
    () => () => {
      if (panFrame.current !== null) cancelAnimationFrame(panFrame.current)
      if (zoomFrame.current !== null) cancelAnimationFrame(zoomFrame.current)
      clearTimeout(zoomSettle.current)
    },
    []
  )
  const changeZoom = (factor: number) =>
    setCamera((c) => ({
      ...c,
      zoom: Math.max(1, Math.min(12, c.zoom * factor)),
    }))
  useEffect(() => {
    const element = svg.current
    if (!element || mode !== "interactive") return
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const c = cameraRef.current,
        rect = element.getBoundingClientRect()
      const zoom = Math.max(
        1,
        Math.min(12, c.zoom * Math.exp(-event.deltaY * 0.002))
      )
      const dx = (event.clientX - rect.left) / rect.width - 0.5
      const dy = (event.clientY - rect.top) / rect.height - 0.5
      const extent = treeViewport(bounds.size, aspect)
      scheduleZoomRef.current({
        ...c,
        zoom,
        x: c.x + dx * extent.width * (1 / c.zoom - 1 / zoom),
        y: c.y + dy * extent.height * (1 / c.zoom - 1 / zoom),
      })
    }
    element.addEventListener("wheel", wheel, { passive: false })
    return () => element.removeEventListener("wheel", wheel)
  }, [bounds.size, mode, aspect])
  const selectTreeNode = useCallback(
    (match: TreeNode, showCallout = true) => {
      showCallout = showCallout && !pinnedIds.has(match.id)
      setCamera((current) => ({
        ...current,
        x: match.x,
        y: match.y,
        zoom: mode === "ascendancy" ? current.zoom : Math.max(current.zoom, 4),
      }))
      setInspect(showCallout ? match.id : null)
      setTouchInspect(false)
      setAttention(
        showCallout
          ? { token: ++attentionSequence.current, glowing: true }
          : null
      )
      setHeld(false)
    },
    [pinnedIds, setCamera, mode]
  )
  const revealedNode = useRef<string | null>(null)
  useEffect(() => {
    if (!initialNodeId) {
      revealedNode.current = null
      return
    }
    if (!pixelWidth || revealedNode.current === initialNodeId) return
    const match =
      all.get(initialNodeId) ??
      data.nodes.find((node) => node.baseId === initialNodeId)
    if (!match) return
    revealedNode.current = initialNodeId
    selectTreeNode(match)
  }, [initialNodeId, all, data.nodes, pixelWidth, selectTreeNode])
  const node = inspect && !pinnedIds.has(inspect) ? all.get(inspect) : undefined
  const socketJewel = jewels.find((jewel) => jewel.origin.id === inspect)
  const affectedJewels = jewels.filter((jewel) =>
    jewel.areas.some((area) => area.affected.includes(inspect || ""))
  )
  const grantingJewels = jewels.filter((jewel) =>
    jewel.grants.includes(inspect || "")
  )
  const jewelArt = socketJewel
    ? describeEquipment(socketJewel.item).artwork?.image
    : undefined
  const active = useMemo(
    () => data.nodes.filter((n) => selected.has(n.id)),
    [data.nodes, selected]
  )
  const size = bounds.size / camera.zoom
  const view = treeViewport(size, aspect)
  const screen = screenCell(view.width)
  const socketed = useMemo(
    () => new Map(jewels.map((jewel) => [jewel.origin.id, jewel])),
    [jewels]
  )
  // Tree units per screen pixel at the widest view each layer is drawn at.
  // Regions only use it to keep non-scaling strokes out of overlap checks, so
  // this upper bound stays correct at every zoom and changes only on resize,
  // sparing every region a re-render as the camera zooms.
  const strokeScaleAt = (zoom: number) =>
    treeViewport(bounds.size / zoom, aspect).width / Math.max(pixelWidth, 1)
  const regionStrokeScale = strokeScaleAt(1)
  const artworkStrokeScale = strokeScaleAt(
    isAscendancyTree || mode === "ascendancy" ? 1 : artworkZoomThreshold
  )
  const showArt =
    (isAscendancyTree ||
      mode === "ascendancy" ||
      camera.zoom >= artworkZoomThreshold) &&
    combinedArtwork
  // Rings drawn around a node sit flush against whichever disc is on screen:
  // the plain dot, or the larger art disc once icons are showing. Their 12 unit
  // stroke is centred on the path, so +6 puts the inner edge on the disc.
  const ringRadius = (n: TreeNode) =>
    showArt
      ? artRadius(n, socketed.has(n.id))
      : socketed.has(n.id)
        ? 55
        : nodeRadius(n)
  function nodeAt(target: EventTarget | null) {
    return target instanceof Element
      ? target.closest("[data-node]")?.getAttribute("data-node") || null
      : null
  }
  const showPalette = showPaletteSelector && nodes.length > 0
  const hasWeaponSet3 = [...weaponSets.entries()].some(
    ([id, set]) => set === 3 && selected.has(id)
  )
  const legend = hasWeaponSets && (
    <ul
      data-slot="tree-legend"
      className={cn(
        "flex list-none gap-3.5 p-0 font-mono text-label text-ink-muted [&_li]:flex [&_li]:items-center [&_li]:gap-1.5 [&_li]:before:size-2 [&_li]:before:rounded-full [&_li]:before:bg-tree-allocated [&_li]:before:content-[''] [&_li[data-weapon-set='1']]:before:bg-weapon-1 [&_li[data-weapon-set='2']]:before:bg-weapon-2 [&_li[data-weapon-set='3']]:before:bg-weapon-3",
        overlayControls
          ? "m-0 min-h-11.5 max-w-full flex-wrap items-center gap-y-1 border border-rule-strong bg-paper px-3.5 py-2 shadow-popup"
          : "ml-3.5 max-md:order-1 max-md:mt-1 max-md:ml-0 max-md:w-full max-md:flex-wrap"
      )}
      aria-label="Weapon set passives"
    >
      <li>{hasWeaponSet3 ? "All sets" : "Both sets"}</li>
      <li data-weapon-set="1">Weapon set 1</li>
      <li data-weapon-set="2">Weapon set 2</li>
      {hasWeaponSet3 && <li data-weapon-set="3">Weapon set 3</li>}
    </ul>
  )
  return (
    <TreePaletteScope
      data-passive-tree=""
      className="relative min-w-0 has-data-[slot=tree-search-panel]:[--field-corner-tr:0px] has-data-[slot=tree-settings]:[--field-corner-tl:0px] data-[mode=interactive]:flex data-[mode=interactive]:h-full data-[mode=interactive]:min-h-0 data-[mode=interactive]:w-full data-[mode=interactive]:flex-1 data-[mode=interactive]:flex-col data-[mode=interactive]:overflow-hidden data-[overlay-controls]:[--field-corner-br:0px] data-[palette]:[--color-tree-allocated-ring:var(--color-tree-allocated-neutral-ring)] data-[palette]:[--color-tree-allocated:var(--color-tree-allocated-neutral)] data-[palette=achroma]:[--color-tree-allocated-ring:var(--color-tree-allocated-achroma-ring)] data-[palette=achroma]:[--color-tree-allocated:var(--color-tree-allocated-achroma)] data-[palette=achroma]:[--color-tree-unallocated-path:var(--color-tree-unallocated-path-achroma)] data-[palette=achroma]:[--color-weapon-1:var(--color-weapon-1-achroma)] data-[palette=achroma]:[--color-weapon-2:var(--color-weapon-2-achroma)] data-[palette=achroma]:[--color-weapon-3:var(--color-weapon-3-achroma)] data-[palette=deutan]:[--color-weapon-1:var(--color-weapon-1-deutan)] data-[palette=deutan]:[--color-weapon-2:var(--color-weapon-2-deutan)] data-[palette=deutan]:[--color-weapon-3:var(--color-weapon-3-deutan)] data-[palette=protan]:[--color-weapon-1:var(--color-weapon-1-protan)] data-[palette=protan]:[--color-weapon-2:var(--color-weapon-2-protan)] data-[palette=protan]:[--color-weapon-3:var(--color-weapon-3-protan)] data-[palette=tritan]:[--color-weapon-1:var(--color-weapon-1-tritan)] data-[palette=tritan]:[--color-weapon-2:var(--color-weapon-2-tritan)] data-[palette=tritan]:[--color-weapon-3:var(--color-weapon-3-tritan)] data-[tree-type=ascendancy]:not-data-[palette=achroma]:[--color-tree-unallocated-path:var(--color-tree-unallocated-path-detail)] data-[tree-type=atlas]:not-data-[palette=achroma]:[--color-tree-unallocated-path:var(--color-tree-unallocated-path-detail)] data-[tree-type=genesis]:not-data-[palette=achroma]:[--color-tree-unallocated-path:var(--color-tree-unallocated-path-detail)] md:has-data-[slot=tree-key]:[--field-corner-bl:0px]"
      data-mode={mode}
      data-tree-type={isAscendancyTree ? "ascendancy" : treeType}
      data-overlay-controls={overlayControls || undefined}
      data-art-visible={showArt ? true : undefined}
    >
      {mode === "interactive" && panel && <TreeSettings>{panel}</TreeSettings>}
      {mode === "interactive" && (
        <div
          data-slot="tree-controls"
          className="my-2.5 mt-5 flex items-center gap-2 in-data-[overlay-controls]:absolute in-data-[overlay-controls]:right-3.5 in-data-[overlay-controls]:bottom-3.5 in-data-[overlay-controls]:z-2 in-data-[overlay-controls]:m-0 in-data-[overlay-controls]:max-w-[calc(100%-28px)] in-data-[overlay-controls]:border in-data-[overlay-controls]:border-rule-strong in-data-[overlay-controls]:bg-paper in-data-[overlay-controls]:p-1.5 in-data-[overlay-controls]:shadow-popup max-md:flex-wrap [&_[data-slot=button]]:border-rule-strong [&_[data-slot=button]]:bg-surface [&_[data-slot=button]]:hover:border-brand-deep [&_[data-slot=button]]:hover:text-brand"
        >
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out"
            disabled={camera.zoom <= 1}
            onClick={() => changeZoom(1 / 1.5)}
          >
            <Minus />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in"
            disabled={camera.zoom >= 12}
            onClick={() => changeZoom(1.5)}
          >
            <Plus />
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setCamera({ ...bounds, zoom: 1 })
              setInspect(null)
              setHeld(false)
            }}
          >
            <RotateCcw />
            Reset
          </Button>
          <span
            ref={zoomLabel}
            data-slot="tree-zoom"
            className="mx-2 min-w-[4ch] text-center font-mono text-label text-brand tabular-nums"
          >
            {camera.zoom.toFixed(1) + "×"}
          </span>
          {!overlayControls && legend}
          {!overlayControls && (
            <span className="ml-auto font-mono text-label text-ink-faint max-md:hidden">
              Drag to pan · Scroll to zoom · Hover or tap to inspect
            </span>
          )}
        </div>
      )}
      {mode === "interactive" && overlayControls && (showPalette || legend) && (
        <div
          data-slot="tree-key"
          className="absolute bottom-3.5 left-3.5 z-2 flex max-w-[calc(100%-28px)] flex-col items-start gap-1.5 max-md:bottom-16.5"
        >
          {showPalette && <TreePaletteSelect />}
          {legend}
        </div>
      )}
      {searchable && mode !== "preview" && (
        <TreeNodeSearch
          nodes={data.nodes}
          onResultsChange={setSearchResults}
          artwork={combinedArtwork}
          searchHotkey={searchHotkey}
          showSearchResults={showSearchResults}
          initialQuery={initialQuery}
          onQuerySync={onQuerySync}
          onSelect={(match) => {
            selectTreeNode(match)
            onSelectNode?.(match.baseId ?? match.id)
          }}
        />
      )}
      {mode !== "preview" && (
        <TreePins
          artwork={combinedArtwork}
          onSelect={(match) => selectTreeNode(match, false)}
        />
      )}
      <div
        data-slot="tree-viewport"
        className="inspection-field mx-auto w-full in-data-[mode=interactive]:min-h-0 in-data-[mode=interactive]:flex-1 in-data-[mode=interactive]:touch-none"
      >
        <svg
          className="block aspect-square w-full cursor-grab touch-none select-none focus-visible:outline-2 focus-visible:-outline-offset-9 focus-visible:outline-focus active:cursor-grabbing in-data-[mode=ascendancy]:cursor-default in-data-[mode=ascendancy]:touch-pan-y in-data-[mode=interactive]:aspect-auto in-data-[mode=interactive]:h-full in-data-[mode=preview]:cursor-default in-data-[mode=preview]:touch-pan-y [&_[data-node]]:cursor-pointer"
          ref={svg}
          role="img"
          tabIndex={mode === "preview" ? -1 : 0}
          aria-label={
            (nodes.length
              ? active.length + " mapped saved passive nodes. "
              : "") +
            label +
            (mode === "interactive"
              ? ". Arrow keys pan, plus and minus zoom, Enter inspects a node, Escape dismisses."
              : mode === "ascendancy"
                ? ". Hover or tap to inspect. Enter inspects a node, Escape dismisses."
                : ". Open the full tree to explore and inspect nodes.")
          }
          viewBox={[
            camera.x - view.width / 2,
            camera.y - view.height / 2,
            view.width,
            view.height,
          ].join(" ")}
          onKeyDown={(event) => {
            if (mode === "preview") return
            if (
              mode === "ascendancy" &&
              event.key !== "Enter" &&
              event.key !== "Escape"
            )
              return
            const step = size * 0.08
            if (
              [
                "ArrowLeft",
                "ArrowRight",
                "ArrowUp",
                "ArrowDown",
                "+",
                "=",
                "-",
                "Escape",
                "Enter",
              ].includes(event.key)
            )
              event.preventDefault()
            if (event.key === "+" || event.key === "=") changeZoom(1.5)
            if (event.key === "-") changeZoom(1 / 1.5)
            if (event.key === "Escape") {
              setInspect(null)
              setHeld(false)
            }
            if (event.key === "Enter") {
              setInspect(
                (
                  visibleNodes.find((n) => !n.start && selected.has(n.id)) ??
                  visibleNodes.find((n) => !n.start)
                )?.id || null
              )
            }
            if (event.key.startsWith("Arrow"))
              setCamera((c) => ({
                ...c,
                x:
                  c.x +
                  (event.key === "ArrowLeft"
                    ? -step
                    : event.key === "ArrowRight"
                      ? step
                      : 0),
                y:
                  c.y +
                  (event.key === "ArrowUp"
                    ? -step
                    : event.key === "ArrowDown"
                      ? step
                      : 0),
              }))
          }}
          onPointerDown={(event) => {
            if (mode !== "interactive") return
            if (event.button !== 0) return
            event.preventDefault()
            dragRect.current = event.currentTarget.getBoundingClientRect()
            pointers.current.set(event.pointerId, {
              x: event.clientX,
              y: event.clientY,
            })
            if (pointers.current.size > 1) finishPan()
            drag.current = {
              x: event.clientX,
              y: event.clientY,
              moved: pointers.current.size > 1,
            }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            if (mode === "preview") return
            if (pointers.current.has(event.pointerId)) {
              const before = [...pointers.current.values()]
              pointers.current.set(event.pointerId, {
                x: event.clientX,
                y: event.clientY,
              })
              const after = [...pointers.current.values()]
              if (before.length >= 2) {
                const distance = (points: typeof before) =>
                  Math.hypot(
                    points[1].x - points[0].x,
                    points[1].y - points[0].y
                  )
                const previousDistance = distance(before)
                if (previousDistance > 0) {
                  const rect = event.currentTarget.getBoundingClientRect()
                  const c = cameraRef.current
                  const zoom = Math.max(
                    1,
                    Math.min(12, (c.zoom * distance(after)) / previousDistance)
                  )
                  const extent = treeViewport(bounds.size, aspect)
                  const midpoint = (points: typeof before) => ({
                    x:
                      ((points[0].x + points[1].x) / 2 - rect.left) /
                        rect.width -
                      0.5,
                    y:
                      ((points[0].y + points[1].y) / 2 - rect.top) /
                        rect.height -
                      0.5,
                  })
                  const from = midpoint(before),
                    to = midpoint(after)
                  scheduleZoom({
                    ...c,
                    zoom,
                    x: c.x + extent.width * (from.x / c.zoom - to.x / zoom),
                    y: c.y + extent.height * (from.y / c.zoom - to.y / zoom),
                  })
                }
                if (!held) setInspect(null)
                return
              }
            }
            const d = drag.current
            if (d) {
              const dx = event.clientX - d.x,
                dy = event.clientY - d.y
              // Touch taps naturally drift; measure from the initial press
              // until a pan starts, while preserving mouse sensitivity.
              const passedThreshold =
                event.pointerType === "touch"
                  ? Math.hypot(dx, dy) > 8
                  : Math.abs(dx) + Math.abs(dy) > 2
              if (passedThreshold || d.moved) {
                d.moved = true
                panDelta.current.x += dx
                panDelta.current.y += dy
                if (panFrame.current === null)
                  panFrame.current = requestAnimationFrame(flushPan)
                d.x = event.clientX
                d.y = event.clientY
                if (!held) setInspect(null)
              }
            } else if (!held || !inspect) {
              const id = nodeAt(event.target)
              if (attention && (!id || id === inspect)) return
              if (id && id !== inspect) setAttention(null)
              if (event.pointerType !== "touch") setTouchInspect(false)
              if (id && !pinnedIds.has(id)) {
                setInspect(id)
              } else if (id) setInspect(null)
              else hideHover()
            }
          }}
          onPointerUp={(event) => {
            if (mode === "preview") return
            if (drag.current?.moved) finishPan()
            if (
              (mode === "ascendancy" ||
                (drag.current && !drag.current.moved)) &&
              !held
            ) {
              const id = nodeAt(
                document.elementFromPoint(event.clientX, event.clientY)
              )
              setInspect(id)
              setTouchInspect(Boolean(id) && event.pointerType === "touch")
            }
            pointers.current.delete(event.pointerId)
            const remaining = pointers.current.values().next().value
            drag.current = remaining ? { ...remaining, moved: true } : null
            if (event.currentTarget.hasPointerCapture(event.pointerId))
              event.currentTarget.releasePointerCapture(event.pointerId)
          }}
          onPointerCancel={(event) => {
            if (drag.current?.moved) finishPan()
            pointers.current.delete(event.pointerId)
            const remaining = pointers.current.values().next().value
            drag.current = remaining ? { ...remaining, moved: true } : null
          }}
          onPointerLeave={(event) => {
            if (event.pointerType !== "touch" && !drag.current) hideHover()
          }}
        >
          <defs>
            {(ascendancyBackground || centerBackground) && (
              <radialGradient id={ascendancyShadeId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="black" stopOpacity={0.65} />
                <stop offset="45%" stopColor="black" stopOpacity={0.4} />
                <stop offset="100%" stopColor="black" stopOpacity={0} />
              </radialGradient>
            )}
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <circle cx=".5" cy=".5" r=".5" />
            </clipPath>
            <pattern
              ref={screenPattern}
              id={screenId}
              patternUnits="userSpaceOnUse"
              width={screen}
              height={screen}
            >
              {/* A faint solid wash under a lighter dot screen keeps the
                  radius legible without the dots competing with the nodes. */}
              <rect
                width={screen}
                height={screen}
                fill="var(--color-brand)"
                fillOpacity={0.035}
              />
              <circle
                cx={screen / 2}
                cy={screen / 2}
                r={screen * 0.22}
                fill="var(--color-brand)"
                fillOpacity={0.19}
              />
            </pattern>
          </defs>
          {centerCircle && (
            <circle
              data-tree-center=""
              cx="0"
              cy="0"
              r={CENTER_RADIUS}
              fill="color-mix(in oklch, var(--color-surface) 85%, var(--color-paper))"
              stroke="var(--color-rule-strong)"
              strokeWidth="6"
              pointerEvents="none"
            />
          )}
          {centerBackground && showArt && (
            <g pointerEvents="none">
              <image
                href={centerBackground}
                x={-CENTER_ART_RADIUS}
                y={-CENTER_ART_RADIUS}
                width={CENTER_ART_RADIUS * 2}
                height={CENTER_ART_RADIUS * 2}
                clipPath={"url(#" + clipId + ")"}
              />
              <circle
                cx="0"
                cy="0"
                r={CENTER_ART_RADIUS}
                fill={"url(#" + ascendancyShadeId + ")"}
              />
            </g>
          )}
          {ascendancyBackground && (
            <g pointerEvents="none">
              <image
                data-ascendancy-background={data.nodes[0].ascendancy}
                href={ascendancyBackground.image}
                x={ascendancyBackground.x - ascendancyBackground.width / 2}
                y={ascendancyBackground.y - ascendancyBackground.height / 2}
                width={ascendancyBackground.width}
                height={ascendancyBackground.height}
                clipPath={"url(#" + clipId + ")"}
              />
              <ellipse
                cx={ascendancyBackground.x}
                cy={ascendancyBackground.y}
                rx={ascendancyBackground.width / 2}
                ry={ascendancyBackground.height / 2}
                fill={"url(#" + ascendancyShadeId + ")"}
              />
            </g>
          )}
          <g pointerEvents="none">
            {[...(entwined?.centers ?? [])].map((id) => {
              const keystone = all.get(id)
              return (
                keystone && (
                  <circle
                    key={id}
                    data-entwined-realities=""
                    cx={keystone.x}
                    cy={keystone.y}
                    r={entwined!.radius}
                    fill="var(--color-tree-unseen)"
                    fillOpacity={0.08}
                    stroke="var(--color-tree-unseen)"
                    strokeOpacity={0.55}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                )
              )
            })}
            {jewels.flatMap((jewel) =>
              jewel.areas.map((area, index) => {
                const { x, y, outer, inner } = area
                const circle = (r: number) =>
                  `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`
                return (
                  <path
                    key={jewel.item.id + "-" + index}
                    data-jewel-radius={jewel.item.name}
                    d={circle(outer) + (inner ? " " + circle(inner) : "")}
                    fillRule="evenodd"
                    fill={"url(#" + screenId + ")"}
                    fillOpacity={socketJewel === jewel ? 1 : 0.6}
                    stroke="var(--color-brand)"
                    strokeOpacity={0.55}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                )
              })
            )}
          </g>
          <Connections
            edges={visibleEdges}
            sourceNodes={data.nodes}
            selected={selected}
            weaponSets={weaponSets}
          />
          {visibleRegions.map((region) => (
            <NodeRegion
              key={region.id}
              id={region.id}
              nodes={region.nodes}
              strokeScale={regionStrokeScale}
              selected={selected}
              weaponSets={weaponSets}
            />
          ))}
          <g pointerEvents="none">
            {jewels.flatMap((jewel) =>
              jewel.grants.map((id) => {
                const granted = all.get(id)
                return (
                  granted && (
                    <circle
                      key={jewel.item.id + id}
                      cx={granted.x}
                      cy={granted.y}
                      r={ringRadius(granted) + 6}
                      fill="none"
                      stroke={weaponColor(weaponSetOf(id))}
                      strokeWidth={12}
                    />
                  )
                )
              })
            )}
          </g>
          {!showArt && (
            <g pointerEvents="none">
              {jewels.map((jewel) => (
                <circle
                  key={jewel.origin.id}
                  data-jewel-socket={jewel.item.name}
                  cx={jewel.origin.x}
                  cy={jewel.origin.y}
                  r={55}
                  fill="var(--color-paper)"
                  stroke={
                    jewel.active
                      ? weaponColor(weaponSetOf(jewel.origin.id))
                      : "var(--color-brand-deep)"
                  }
                  strokeOpacity={jewel.active ? 1 : 0.4}
                  strokeWidth={jewel.active ? 2 : 1}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </g>
          )}
          {showArt && (
            <ArtworkLayer
              regions={visibleRegions}
              centerX={camera.x}
              centerY={camera.y}
              artwork={showArt}
              socketed={socketed}
              allocated={allocatedArtwork}
              weaponSets={weaponSets}
              clipId={clipId}
              strokeScale={artworkStrokeScale}
            />
          )}
          {/* Keep the tooltip anchor independent of culled geometry so a held
              inspection survives panning beyond the visibility buffer. */}
          <circle
            ref={inspectionAnchor}
            data-inspection-anchor=""
            cx={node?.x ?? 0}
            cy={node?.y ?? 0}
            r={node ? nodeRadius(node) : 0}
            fill="none"
            pointerEvents="none"
          />
          {node && (
            <circle
              key={node.id + (showArt ? "-art" : "")}
              data-slot="tree-inspect-ring"
              className="animate-[tree-ring-thicken_220ms_var(--ease-out)_both] [filter:drop-shadow(0_0_10px_color-mix(in_oklab,currentColor_60%,transparent))_drop-shadow(0_0_24px_color-mix(in_oklab,currentColor_30%,transparent))] motion-reduce:animate-none"
              style={
                {
                  "--tree-ring-inner-radius": `${ringRadius(node)}px`,
                } as CSSProperties
              }
              cx={node.x}
              cy={node.y}
              r={ringRadius(node) + 6}
              fill="none"
              color={
                selected.has(node.id) && weaponSetOf(node.id)
                  ? weaponColor(weaponSetOf(node.id))
                  : node.unseenPaths
                    ? "var(--color-tree-unseen)"
                    : "var(--color-tree-allocated-ring)"
              }
              stroke="currentColor"
              strokeOpacity={0.75}
              strokeWidth={12}
              pointerEvents="none"
            />
          )}
          <SearchHighlights
            nodes={visibleNodes}
            matches={highlightedIds}
            showArt={Boolean(showArt)}
            socketed={socketed}
          />
        </svg>
        <Popover
          open={!!node}
          onOpenChange={(open, details) => {
            if (attention) return
            if (
              !open &&
              details.event.target instanceof Node &&
              svg.current?.contains(details.event.target)
            )
              return
            if (!open) {
              setInspect(null)
              setHeld(false)
            }
          }}
        >
          {node && (
            <InspectionTooltipContent
              pinningEnabled={pinningEnabled}
              showPin={held || touchInspect || Boolean(attention)}
              freeze={held}
              pinId={`${version}:${treeType}:${node.id}`}
              pinLabel={`${node.name} details`}
              treeTarget={{
                node,
                source: () => svg.current,
                anchor: () => {
                  const element = svg.current
                  const matrix = element?.getScreenCTM()
                  if (!element || !matrix) return null
                  const point = new DOMPoint(node.x, node.y).matrixTransform(
                    matrix
                  )
                  const viewportBounds = element.getBoundingClientRect()
                  if (
                    point.x < Math.max(0, viewportBounds.left) ||
                    point.x > Math.min(innerWidth, viewportBounds.right) ||
                    point.y < Math.max(0, viewportBounds.top) ||
                    point.y > Math.min(innerHeight, viewportBounds.bottom)
                  )
                    return null
                  const radius = nodeRadius(node)
                  const rx = radius * Math.hypot(matrix.a, matrix.c)
                  const ry = radius * Math.hypot(matrix.b, matrix.d)
                  return new DOMRect(point.x - rx, point.y - ry, rx * 2, ry * 2)
                },
              }}
              onPin={() => {
                setInspect(null)
                setHeld(false)
                setAttention(null)
              }}
              data-search-callout={Boolean(attention) || undefined}
              data-attention={attention?.glowing || undefined}
              className="data-[attention=true]:border-focus data-[attention=true]:shadow-attention [&_[data-slot=popover-title]]:text-tooltip-heading [&_[data-slot=popover-title]]:leading-[1.1] [&_[data-slot=tree-lines]>li]:text-sm [&_ol]:text-sm [&_section_p]:text-sm [&>p]:mt-1.5 [&>p]:text-xs [&>p]:leading-normal [&>p]:text-ink-muted"
              data-held={held || Boolean(attention) || touchInspect}
              data-hover-only={!held && !attention && !touchInspect}
              positionerClassName="[--tree-pin-border:var(--color-tree-pin-border)] [--inspection-border:var(--tree-pin-border)]"
              aria-label="Passive node details"
              side="top"
              sideOffset={28}
              collisionPadding={12}
              collisionAvoidance={{
                side: "flip",
                align: "shift",
                fallbackAxisSide: "end",
              }}
              positionMethod="fixed"
              anchor={() => inspectionAnchor.current}
              initialFocus={false}
              finalFocus={false}
              onPointerLeave={(event) => {
                if (event.pointerType !== "touch") hideHover()
              }}
            >
              <PassiveHeading
                node={node}
                name={socketJewel?.item.name || node.name}
                image={jewelArt || combinedArtwork?.[node.icon]}
                allocated={selected.has(node.id)}
                weaponSet={weaponSetOf(node.id)}
              />
              {affectedJewels.some((jewel) => jewel.timeless) && (
                <p>Base passive — conquered effects are not calculated.</p>
              )}
              <GemKeywordProvider>
                {socketJewel ? (
                  <Lines items={socketJewel.lines.slice(3)} interactive />
                ) : (
                  <PassiveNodeEffects node={node} interactive />
                )}
              </GemKeywordProvider>
              {socketJewel?.warning && <p>{socketJewel.warning}</p>}
              {grantingJewels.map((jewel) => (
                <p key={jewel.item.id}>Granted by {jewel.item.name}</p>
              ))}
              {affectedJewels.map((jewel) => (
                <Fragment key={jewel.item.id}>
                  <p className="relative pl-3.5 [&_svg]:absolute [&_svg]:top-[0.32em] [&_svg]:-left-px [&_svg]:size-2.5">
                    <Radius aria-hidden="true" />
                    Within {jewel.item.name} radius
                    {jewel.timeless ? " · Conquered" : ""}
                  </p>
                  <Lines
                    items={radiusBenefits(jewel, node)}
                    hideSingleMarker={false}
                    className="mt-1 ml-3.5"
                  />
                </Fragment>
              ))}
              {entwined?.placed.has(node.id) && (
                <p className="relative pl-3.5 [&_svg]:absolute [&_svg]:top-[0.32em] [&_svg]:-left-px [&_svg]:size-2.5">
                  <span className="text-tree-unseen">
                    <Radius aria-hidden="true" />
                    Within radius of an Entwined Realities keystone
                  </span>
                </p>
              )}
            </InspectionTooltipContent>
          )}
        </Popover>
      </div>
    </TreePaletteScope>
  )
}

export function PassiveTree(props: ComponentProps<typeof PassiveTreeContent>) {
  return (
    <TooltipPinScope
      pinningEnabled={props.pinningEnabled}
      maxPinnedTooltips={props.maxPinnedTooltips ?? 1}
      resetKey={props.version}
    >
      <PassiveTreeContent {...props} />
    </TooltipPinScope>
  )
}

function PassiveTreeContent({
  version,
  nodes,
  sockets = [],
  attributeOverrides,
  items = [],
  weaponSets: weaponSetLists = [[], []],
  ascendancy,
  showPaletteSelector = true,
  ...searchOptions
}: TreeSearchOptions &
  TooltipPinOptions & {
    showPaletteSelector?: boolean
    ascendancy?: string
    version: string
    nodes: string[]
    sockets?: { nodeId: string; itemId: string }[]
    attributeOverrides?: AttributeOverrides
    items?: BuildSnapshot["items"]
    /** Node IDs allocated only with weapon set 1, set 2, and optionally set 3. */
    weaponSets?: [string[], string[]] | [string[], string[], string[]]
  }) {
  const [initialNodeId, setInitialNodeId] = useState<string>()
  const weaponSets = useMemo<WeaponSets>(
    () =>
      new Map<string, WeaponSet>([
        ...weaponSetLists[0].map((id) => [id, 1] as const),
        ...weaponSetLists[1].map((id) => [id, 2] as const),
        ...(weaponSetLists[2] ?? []).map((id) => [id, 3] as const),
      ]),
    [weaponSetLists]
  )
  const tree = useQuery({
    queryKey: [dataReleaseKey, "passive-tree-v4", version],
    enabled: isTreeVersion(version),
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(
        "/pob-trees/v4/" + version + ".json"
      )
      if (!response.ok) throw new Error("Tree data unavailable")
      return (await response.json()) as TreeData
    },
  })
  const jewels = useMemo(
    () => (tree.data ? treeJewels(tree.data.nodes, sockets, items, nodes) : []),
    [tree.data, sockets, items, nodes]
  )
  const entwined = useMemo(
    () =>
      tree.data
        ? entwinedRealities(tree.data.nodes, tree.data.edges, nodes)
        : undefined,
    [tree.data, nodes]
  )
  const maps = useMemo(() => {
    if (!tree.data) return []
    const selected = new Set(nodes)
    const ascendancies = [
      ...new Set(
        tree.data.nodes
          .filter((n) => selected.has(n.id) && n.ascendancy)
          .map((n) =>
            ascendancy === "Abyssal Lich" && n.ascendancy === "Lich"
              ? ascendancy
              : n.ascendancy
          )
      ),
    ]
    if (
      ascendancy &&
      isTreeVersion(version) &&
      ascendancyTrees[version].some((choice) => choice.value === ascendancy) &&
      !ascendancies.includes(ascendancy)
    )
      ascendancies.push(ascendancy)
    return ["", ...ascendancies]
      .map((name) => {
        const filtered = tree.data.nodes.filter((n) => n.ascendancy === name)
        const ids = new Set(filtered.map((n) => n.id))
        return {
          name,
          data: {
            nodes: filtered,
            edges: tree.data.edges.filter(
              (e) => ids.has(e.from) && ids.has(e.to)
            ),
          },
        }
      })
      .filter(
        (map) =>
          map.data.nodes.length ||
          (isTreeVersion(version) &&
            ascendancyTrees[version].some(
              (choice) => choice.value === map.name
            ))
      )
  }, [tree.data, nodes, ascendancy, version])
  const artwork = useQuery({
    queryKey: [dataReleaseKey, "tree-art-v2", version],
    enabled: !!tree.data,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(
        "/pob-trees/art-v2/" + version + ".json"
      )
      if (!response.ok) throw new Error("Tree artwork unavailable")
      return (await response.json()) as Record<string, string>
    },
  })
  if (!isTreeVersion(version))
    return (
      <p
        className={cn(
          buildSectionMainClass,
          emptyStateVariants({ frame: "dashed" })
        )}
      >
        The map for this tree version is not available yet. Its {nodes.length}{" "}
        node IDs are preserved in the export.
      </p>
    )
  if (tree.isError)
    return (
      <div
        className={cn(
          buildSectionMainClass,
          emptyStateVariants({ frame: "dashed" })
        )}
      >
        Tree data could not be loaded.{" "}
        <Button variant="outline" onClick={() => tree.refetch()}>
          Retry
        </Button>
      </div>
    )
  if (!tree.data)
    return (
      <p
        className={cn(
          buildSectionMainClass,
          emptyStateVariants({ frame: "dashed" })
        )}
        role="status"
      >
        Loading passive tree…
      </p>
    )
  const unmapped = nodes.filter(
    (id) => !tree.data.nodes.some((n) => n.id === id)
  )
  const attributes = treeAttributes(tree.data.nodes, nodes, attributeOverrides)
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) setInitialNodeId(undefined)
      }}
    >
      <div
        className={cn(
          buildSectionMainClass,
          "[&_[data-passive-tree]_svg]:aspect-auto [&_[data-passive-tree]_svg]:h-(--build-tree-height,760px) max-lg:[&_[data-passive-tree]_svg]:aspect-square max-lg:[&_[data-passive-tree]_svg]:h-auto [&_h3]:mb-4 [&_h3]:font-display [&_h3]:text-xl [&_h3]:leading-[1.2] [&_h3]:font-medium [&>section]:max-w-none [&>section+section]:mt-8"
        )}
      >
        {maps.map((map) => (
          <section key={version + map.name + nodes.join(",")}>
            {map.name ? (
              <>
                <h3>{map.name} ascendancy</h3>
                <AscendancyTree
                  {...searchOptions}
                  section={map.name}
                  nodes={nodes}
                  version={version}
                  weaponSets={weaponSets}
                  showSelector={false}
                />
              </>
            ) : (
              <>
                <div
                  data-slot="tree-preview"
                  className="group/tree-preview relative overflow-hidden"
                >
                  <TreeMap
                    {...searchOptions}
                    data={map.data}
                    defaultAscendancy={
                      ascendancy || maps.find((entry) => entry.name)?.name
                    }
                    nodes={nodes}
                    label="Passive tree preview"
                    version={version}
                    jewels={jewels}
                    entwined={entwined}
                    weaponSets={weaponSets}
                    mode="preview"
                  />
                  <DialogTrigger
                    render={
                      <Button className="absolute inset-0 size-full rounded-none border-0 bg-transparent text-paper before:pointer-events-none before:absolute before:top-1/2 before:left-1/2 before:size-160 before:-translate-x-1/2 before:-translate-y-1/2 before:dot-screen before:mask-(--dither-glow) before:mask-center before:mask-no-repeat before:text-brand before:opacity-0 before:transition-opacity before:duration-160 before:content-[''] group-hover/tree-preview:before:opacity-40 hover:bg-transparent focus-visible:before:opacity-40 [&>span]:relative [&>span]:translate-y-2 [&>span]:border [&>span]:border-brand-ink [&>span]:bg-brand [&>span]:px-5.5 [&>span]:py-3 [&>span]:text-sm [&>span]:font-medium [&>span]:opacity-0 [&>span]:shadow-[0_0_0_4px_var(--color-paper)] [&>span]:transition [&>span]:duration-160 group-hover/tree-preview:[&>span]:translate-y-0 group-hover/tree-preview:[&>span]:opacity-100 focus-visible:[&>span]:translate-y-0 focus-visible:[&>span]:opacity-100 [@media(hover:none)]:[&>span]:translate-y-0 [@media(hover:none)]:[&>span]:opacity-100" />
                    }
                    onClick={() => setInitialNodeId(undefined)}
                  >
                    <span>Open tree</span>
                  </DialogTrigger>
                </div>
                <DialogContent
                  fullscreen
                  data-tree-fullscreen=""
                  className="flex flex-col gap-0 overflow-hidden rounded-none border-0 paper-grid px-4 pt-4.5 pb-4 shadow-none max-sm:p-3 [&>[data-passive-tree]]:flex [&>[data-passive-tree]]:min-h-0 [&>[data-passive-tree]]:flex-1 [&>[data-passive-tree]]:flex-col [&>[data-passive-tree]>.inspection-field]:min-h-0 [&>[data-passive-tree]>.inspection-field]:flex-1 [&>[data-passive-tree]>.inspection-field>svg]:aspect-auto [&>[data-passive-tree]>.inspection-field>svg]:h-full [&>[data-passive-tree]>.inspection-field>svg]:w-full [&>[data-slot=dialog-title]]:shrink-0 [&>[data-slot=dialog-title]]:border-b [&>[data-slot=dialog-title]]:border-rule-strong [&>[data-slot=dialog-title]]:pt-0.5 [&>[data-slot=dialog-title]]:pr-12 [&>[data-slot=dialog-title]]:pb-3 [&>[data-slot=dialog-title]]:font-display [&>[data-slot=dialog-title]]:text-3xl [&>[data-slot=dialog-title]]:leading-[1.1] [&>[data-slot=dialog-title]]:font-medium [&>[data-slot=dialog-title]]:italic max-sm:[&>[data-slot=dialog-title]]:text-xl"
                >
                  <DialogTitle>Passive tree</DialogTitle>
                  <TreeMap
                    {...searchOptions}
                    initialNodeId={initialNodeId}
                    data={map.data}
                    defaultAscendancy={
                      ascendancy || maps.find((entry) => entry.name)?.name
                    }
                    nodes={nodes}
                    label="Passive tree"
                    version={version}
                    jewels={jewels}
                    entwined={entwined}
                    weaponSets={weaponSets}
                    showPaletteSelector={showPaletteSelector}
                    overlayControls
                    isolatedPins
                  />
                </DialogContent>
              </>
            )}
          </section>
        ))}
        {unmapped.length > 0 && (
          <Note className="my-3">
            {unmapped.length} special or unknown node IDs cannot be placed on
            this map: {unmapped.join(", ")}
          </Note>
        )}
      </div>
      <aside className={cn(buildSectionAsideClass, "grid min-w-0 gap-6")}>
        <div data-slot="tree-key-passives">
          <h3 className="mb-1 border-b border-rule-strong pb-2 mono-label text-ink-muted">
            Keystone passives
          </h3>
          {tree.data.nodes
            .filter((n) => nodes.includes(n.id) && n.keystone)
            .map((n) => (
              <section
                key={n.id}
                data-slot="tree-keystone-card"
                className="popup-corners dither-fade relative isolate mt-3.5 border border-rule-strong bg-paper-deep px-4.5 pt-4.5 pb-4 wrap-anywhere text-ink [--dither-opacity:0.07] [&_h4]:font-display [&_h4]:text-card-title [&_h4]:leading-[1.1] [&_h4]:font-medium [&_h4]:text-brand"
              >
                <PassiveHeading
                  node={n}
                  image={artwork.data?.[n.icon]}
                  allocated
                  weaponSet={weaponSets.get(n.id)}
                  inline
                />
                <PassiveNodeEffects node={n} />
                <DialogTrigger
                  render={
                    <Button
                      variant="ghost"
                      className="absolute inset-0 size-full rounded-[inherit] border-0 bg-transparent p-0 shadow-none hover:bg-transparent focus-visible:outline-brand"
                    />
                  }
                  aria-label={`Show ${n.name} in passive tree`}
                  onClick={() => setInitialNodeId(n.id)}
                />
              </section>
            ))}
          {!tree.data.nodes.some((n) => nodes.includes(n.id) && n.keystone) && (
            <Note className="my-3">
              No Keystone passives allocated in this tree.
            </Note>
          )}
        </div>
        <section
          data-slot="tree-attributes"
          className="[&_small]:mt-1 [&_small]:block [&_small]:text-fine [&_small]:text-ink-muted [&_strong]:font-medium [&_strong]:text-ink [&_table]:mt-1 [&_table]:w-full [&_table]:table-fixed [&_table]:border-collapse [&_table]:text-2xs [&_tbody_th]:font-sans [&_tbody_th]:text-2xs [&_tbody_th]:font-medium [&_tbody_th]:tracking-normal [&_tbody_th]:normal-case [&_td]:border-b [&_td]:border-rule [&_td]:px-0.75 [&_td]:py-2.5 [&_td]:text-right [&_td]:font-mono [&_td]:whitespace-normal [&_td]:tabular-nums [&_th]:border-b [&_th]:border-rule [&_th]:px-0.75 [&_th]:py-2.5 [&_th]:text-right [&_th]:whitespace-normal [&_th:first-child]:w-[34%] [&_th:first-child]:text-left [&_thead_th]:font-mono [&_thead_th]:text-fine [&_thead_th]:font-medium [&_thead_th]:tracking-label [&_thead_th]:text-ink-muted [&_thead_th]:uppercase [&>p]:mt-3 [&>p]:font-mono [&>p]:text-label [&>p]:leading-relaxed [&>p]:text-ink-muted"
        >
          <div className="mb-1 flex items-center justify-between gap-2 border-b border-rule-strong pb-2 mono-label text-ink-muted [&_[data-slot=button]]:size-5.5 [&_[data-slot=button]]:text-ink-muted [&_h3]:m-0 [&_h3]:border-0 [&_h3]:p-0">
            <h3>Attributes from passives</h3>
            <Popover>
              <PopoverTrigger
                openOnHover
                render={<Button variant="ghost" size="icon-sm" />}
                aria-label="About passive attributes"
              >
                <Info aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent
                className="max-w-[calc(100vw-24px)] border-rule bg-surface p-3.5 text-2xs leading-relaxed text-ink-muted [&_[data-slot=popover-title]]:text-ink [&_a]:text-brand [&_a]:underline"
                side="top"
                collisionPadding={12}
              >
                <PopoverTitle>Selected passive attributes</PopoverTitle>
                <PopoverDescription>
                  Attribute nodes are small passives dedicated to flat
                  attributes, including the author’s saved choices. Other
                  passives includes flat bonuses on mixed nodes, notables, and
                  ascendancies. Percentage increases are listed separately, not
                  applied to the flat totals. These are base tree values:
                  character starting attributes, gear, jewels, radius effects,
                  and conditional bonuses are excluded.
                  {(weaponSetLists[0].length > 0 ||
                    weaponSetLists[1].length > 0 ||
                    (weaponSetLists[2]?.length ?? 0) > 0) &&
                    " Counts include allocations across weapon sets, once per node; these are not simultaneous character totals."}
                </PopoverDescription>
              </PopoverContent>
            </Popover>
          </div>
          <table>
            <thead>
              <tr>
                <th>Attribute</th>
                <th>Nodes</th>
                <th>Other</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {attributes.rows.map((row) => (
                <tr key={row.name}>
                  <th scope="row">{row.name}</th>
                  <td>
                    <strong>+{row.dedicated}</strong>
                    <small>
                      {row.nodes} {row.nodes === 1 ? "node" : "nodes"}
                    </small>
                  </td>
                  <td>+{row.other}</td>
                  <td>
                    <strong>+{row.dedicated + row.other}</strong>
                    {row.increased !== 0 && (
                      <small>
                        {row.increased > 0 ? "+" : ""}
                        {row.increased}% separately
                      </small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {attributes.unresolved > 0 && (
            <p>
              {attributes.unresolved} attribute{" "}
              {attributes.unresolved === 1 ? "node has" : "nodes have"} no saved
              choice and {attributes.unresolved === 1 ? "is" : "are"} excluded.
            </p>
          )}
          {attributes.unmapped > 0 && (
            <p>{attributes.unmapped} unmapped node IDs are excluded.</p>
          )}
        </section>
      </aside>
    </Dialog>
  )
}

/** Unallocated explorer, sharing the build renderer and its cached snapshots. */
export type TreeType = "passive" | "ascendancy" | StaticTreeType
type StaticTreeType = keyof typeof staticTrees

/** Standalone snapshots with no version history or ascendancy overlay. */
const staticTrees = {
  atlas: {
    data: "/atlas-trees/v2/tree.json",
    art: "/atlas-trees/v2/art.json",
    name: "Atlas",
    label: "Atlas Passive Tree",
  },
  genesis: {
    data: "/genesis-trees/v1/tree.json",
    art: "/genesis-trees/v1/art.json",
    name: "Genesis",
    label: "The Genesis Tree",
  },
} as const

export type TreePanelOptions = TreeSearchOptions &
  TooltipPinOptions & {
    showPanel?: boolean
    showVersionSelector?: boolean
    showAscendancySelector?: boolean
    showPaletteSelector?: boolean
    /** Locks the displayed ascendancy and hides its selector. Use "None" for none. */
    defaultAscendancy?: string
    allocatedNodes?: string[]
  }

export function TreeExplorer(
  props: ComponentProps<typeof TreeExplorerContent>
) {
  return (
    <TooltipPinScope
      pinningEnabled={props.pinningEnabled}
      maxPinnedTooltips={props.maxPinnedTooltips ?? 5}
      resetKey={`${props.version}:${props.type}:${props.section}:${props.showUnseen}:${props.defaultAscendancy}`}
    >
      <TreeExplorerContent {...props} />
    </TooltipPinScope>
  )
}

function TreeExplorerContent({
  version,
  type,
  options,
  section,
  onSectionChange,
  showUnseen,
  onShowUnseenChange,
  ...panelOptions
}: TreePanelOptions & {
  type: TreeType
  options: ReactNode
  version: string
  section: string
  onSectionChange: (section: string) => void
  showUnseen: boolean
  onShowUnseenChange: (checked: boolean) => void
}) {
  if (type === "ascendancy")
    return (
      <div className="relative h-full min-h-0 flex-1 overflow-hidden [&>div]:h-full [&>div]:overflow-hidden [&>div>[data-passive-tree]]:flex [&>div>[data-passive-tree]]:h-full [&>div>[data-passive-tree]]:min-h-0 [&>div>[data-passive-tree]]:flex-col [&>div>[data-passive-tree]>.inspection-field]:min-h-0 [&>div>[data-passive-tree]>.inspection-field]:flex-1 [&>div>[data-passive-tree]>.inspection-field>svg]:aspect-auto [&>div>[data-passive-tree]>.inspection-field>svg]:h-full">
        <AscendancyTree
          pinningEnabled={panelOptions.pinningEnabled}
          maxPinnedTooltips={panelOptions.maxPinnedTooltips}
          searchable={panelOptions.searchable}
          searchHotkey={panelOptions.searchHotkey}
          showSearchResults={panelOptions.showSearchResults}
          initialQuery={panelOptions.initialQuery}
          onQuerySync={panelOptions.onQuerySync}
          initialNodeId={panelOptions.initialNodeId}
          onSelectNode={panelOptions.onSelectNode}
          options={
            panelOptions.showPanel !== false &&
            panelOptions.showVersionSelector !== false
              ? options
              : undefined
          }
          version={version}
          section={panelOptions.defaultAscendancy ?? section}
          onSectionChange={onSectionChange}
          showSelector={
            panelOptions.showPanel !== false &&
            panelOptions.showAscendancySelector !== false &&
            panelOptions.defaultAscendancy === undefined
          }
        />
      </div>
    )
  return (
    <PassiveAtlasExplorer
      type={type}
      options={options}
      version={version}
      showUnseen={showUnseen}
      onShowUnseenChange={onShowUnseenChange}
      section={section}
      onSectionChange={onSectionChange}
      {...panelOptions}
    />
  )
}

function PassiveAtlasExplorer({
  version,
  type,
  options,
  showUnseen,
  onShowUnseenChange,
  section,
  onSectionChange,
  showPanel = true,
  showVersionSelector = true,
  showAscendancySelector = true,
  showPaletteSelector = true,
  defaultAscendancy,
  allocatedNodes = [],
  ...searchOptions
}: TreePanelOptions & {
  type: TreeType
  options: ReactNode
  version: string
  showUnseen: boolean
  onShowUnseenChange: (checked: boolean) => void
  section: string
  onSectionChange: (section: string) => void
}) {
  const choices = isTreeVersion(version) ? ascendancyTrees[version] : []
  const selectedAscendancy = choices.find(
    (choice) =>
      choice.value ===
      (defaultAscendancy ??
        (showPanel && showAscendancySelector ? section : "None"))
  )
  const center = useQuery({
    queryKey: [dataReleaseKey, "ascendancy-tree-v1", selectedAscendancy?.data],
    enabled: type === "passive" && Boolean(selectedAscendancy),
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(selectedAscendancy!.data)
      if (!response.ok) throw new Error("Ascendancy data unavailable")
      return (await response.json()) as TreeData
    },
  })
  const centerArt = useQuery({
    queryKey: [dataReleaseKey, "tree-art", selectedAscendancy?.art],
    enabled: type === "passive" && Boolean(selectedAscendancy),
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(selectedAscendancy!.art)
      if (!response.ok) throw new Error("Ascendancy artwork unavailable")
      return (await response.json()) as Record<string, string>
    },
  })
  const centeredTree = useMemo(() => {
    if (!center.data || !selectedAscendancy || type !== "passive")
      return undefined
    const backgrounds = isTreeVersion(version)
      ? ascendancyBackgrounds.versions[version]
      : {}
    return centerAscendancy(
      center.data,
      (
        backgrounds as Record<
          string,
          { image: string; x: number; y: number; width: number; height: number }
        >
      )[selectedAscendancy.value]
    )
  }, [center.data, selectedAscendancy, version, type])
  const unseenEnabled = selectedAscendancy?.value === "Oracle" && showUnseen
  const unseen = useMemo(
    () =>
      new Set<string>(
        isTreeVersion(version) ? unseenTreeNodes.versions[version] : []
      ),
    [version]
  )
  const tree = useQuery({
    queryKey: [dataReleaseKey, "passive-explorer-v1", version],
    enabled: !(type in staticTrees),
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(
        "/pob-trees/passives-v1/" + version + ".json"
      )
      if (!response.ok) throw new Error("Tree data unavailable")
      return (await response.json()) as TreeData
    },
  })
  const selectedSection = ""
  const staticTree =
    type === "passive" || type === "ascendancy" ? undefined : staticTrees[type]
  const isStatic = Boolean(staticTree)
  const staticQuery = useQuery({
    queryKey: [dataReleaseKey, "static-tree", staticTree?.data],
    enabled: isStatic,
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetchDataAsset(staticTree!.data)
      if (!response.ok) throw new Error(`${staticTree!.name} data unavailable`)
      return (await response.json()) as TreeData
    },
  })
  // Stable full geometry keeps visibility toggles from moving the camera.
  const frameNodes = useMemo(
    () =>
      isStatic
        ? (staticQuery.data?.nodes ?? [])
        : (tree.data?.nodes.filter(
            (node) => node.ascendancy === selectedSection
          ) ?? []),
    [isStatic, staticQuery.data, tree.data, selectedSection]
  )
  const data = useMemo(() => {
    if (isStatic) return staticQuery.data
    if (!tree.data) return undefined
    const nodes = frameNodes
      .filter((node) => unseenEnabled || !unseen.has(node.id))
      .map((node) =>
        unseen.has(node.id) ? { ...node, unseenPaths: true } : node
      )
    const ids = new Set(nodes.map((node) => node.id))
    return {
      nodes: [...nodes, ...(centeredTree?.nodes ?? [])],
      edges: [
        ...tree.data.edges.filter(
          (edge) => ids.has(edge.from) && ids.has(edge.to)
        ),
        ...(centeredTree?.edges ?? []),
      ],
    }
  }, [
    isStatic,
    staticQuery.data,
    tree.data,
    frameNodes,
    unseenEnabled,
    unseen,
    centeredTree,
  ])
  const activeQuery = isStatic ? staticQuery : tree
  return (
    <div className="relative h-full min-h-0 flex-1 overflow-hidden">
      {activeQuery.isError ? (
        <EmptyState frame="dashed" role="alert">
          {staticTree?.name ?? "Tree"} data could not be loaded.{" "}
          <Button onClick={() => void activeQuery.refetch()}>Retry</Button>
        </EmptyState>
      ) : !data ? (
        <EmptyState frame="dashed" role="status">
          Loading {staticTree?.name ?? "passive"} tree…
        </EmptyState>
      ) : (
        <TreeMap
          {...searchOptions}
          key={isStatic ? type : version + selectedSection}
          data={data}
          treeType={isStatic ? type : "passive"}
          frameNodes={frameNodes}
          panel={
            !isStatic && showPanel ? (
              <>
                {showVersionSelector && options}
                {showAscendancySelector && defaultAscendancy === undefined && (
                  <Field>
                    <FieldLabel>Show ascendancy</FieldLabel>
                    <Select
                      value={selectedAscendancy?.value ?? "None"}
                      items={[{ value: "None", label: "None" }, ...choices]}
                      onValueChange={(value) => {
                        if (value !== null) onSectionChange(value)
                      }}
                    >
                      <SelectTrigger
                        className="h-9"
                        aria-label="Show ascendancy"
                        optionLabels={[
                          "None",
                          ...choices.map((choice) => choice.label),
                        ]}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="None">None</SelectItem>
                        {choices.map((choice) => (
                          <SelectItem key={choice.value} value={choice.value}>
                            {choice.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                {selectedAscendancy?.value === "Oracle" && (
                  <label className="flex items-center gap-2 text-xs text-ink-muted">
                    <Checkbox
                      checked={unseenEnabled && unseen.size > 0}
                      onCheckedChange={onShowUnseenChange}
                      disabled={!unseen.size}
                    />
                    Paths Not Taken
                  </label>
                )}
                {center.isError && selectedAscendancy && (
                  <Button onClick={() => void center.refetch()}>
                    Retry ascendancy
                  </Button>
                )}
              </>
            ) : undefined
          }
          centerCircle={!isStatic}
          centerBackground={
            selectedAscendancy && centeredTree && isTreeVersion(version)
              ? (
                  ascendancyBackgrounds.versions[version] as Record<
                    string,
                    { image: string } | undefined
                  >
                )[selectedAscendancy.value]?.image
              : undefined
          }
          extraArtwork={centerArt.data}
          showPaletteSelector={showPanel && showPaletteSelector}
          nodes={allocatedNodes}
          label={staticTree?.label ?? "Passive tree"}
          version={version}
          jewels={[]}
          weaponSets={new Map()}
          artworkUrl={staticTree?.art}
          overlayControls
        />
      )}
    </div>
  )
}

export function AscendancyTree(
  props: ComponentProps<typeof AscendancyTreeContent>
) {
  return (
    <TooltipPinScope
      pinningEnabled={props.pinningEnabled}
      maxPinnedTooltips={props.maxPinnedTooltips ?? 5}
      resetKey={`${props.version}:${props.section}`}
    >
      <AscendancyTreeContent {...props} />
    </TooltipPinScope>
  )
}

function AscendancyTreeContent({
  options,
  version,
  section,
  onSectionChange,
  showSelector = true,
  nodes = [],
  weaponSets = new Map(),
  ...searchOptions
}: TreeSearchOptions &
  TooltipPinOptions & {
    options?: ReactNode
    version: string
    section: string
    onSectionChange?: (section: string) => void
    showSelector?: boolean
    nodes?: string[]
    weaponSets?: WeaponSets
  }) {
  const choices = isTreeVersion(version) ? ascendancyTrees[version] : []
  const current =
    choices.find((choice) => choice.value === section) ?? choices.at(0)
  const [localSection, setLocalSection] = useState(section)
  const selected = onSectionChange
    ? current
    : (choices.find((choice) => choice.value === localSection) ?? current)
  const tree = useQuery({
    queryKey: [dataReleaseKey, "ascendancy-tree-v1", selected?.data],
    enabled: Boolean(selected),
    staleTime: Infinity,
    queryFn: async () => {
      if (!selected) throw new Error("Ascendancy tree unavailable")
      const response = await fetchDataAsset(selected.data)
      if (!response.ok) throw new Error("Ascendancy tree unavailable")
      return (await response.json()) as TreeData
    },
  })
  useQuery({
    queryKey: [dataReleaseKey, "tree-art", selected?.art],
    enabled: Boolean(selected),
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      if (!selected) throw new Error("Tree artwork unavailable")
      const response = await fetchDataAsset(selected.art)
      if (!response.ok) throw new Error("Tree artwork unavailable")
      return (await response.json()) as Record<string, string>
    },
  })
  const remappedWeaponSets = useMemo<WeaponSets>(() => {
    const mapped = new Map<string, WeaponSet>()
    for (const node of tree.data?.nodes ?? []) {
      const set =
        weaponSets.get(node.id) ?? weaponSets.get(node.baseId ?? node.id)
      if (set) mapped.set(node.id, set)
    }
    return mapped
  }, [tree.data, weaponSets])
  return (
    <div
      data-ascendancy-tree=""
      className="relative min-h-0 flex-1 has-data-[slot=tree-search-panel]:[--field-corner-tr:0px] has-data-[slot=tree-settings]:[--field-corner-tl:0px]"
    >
      {(options || showSelector) && (
        <TreeSettings>
          {options}
          {showSelector && (
            <Field>
              <FieldLabel>Ascendancy</FieldLabel>
              <Select
                value={selected?.value ?? ""}
                items={choices}
                onValueChange={(value) => {
                  if (value !== null) {
                    setLocalSection(value)
                    onSectionChange?.(value)
                  }
                }}
              >
                <SelectTrigger
                  className="h-9"
                  aria-label="Ascendancy"
                  optionLabels={choices.map((choice) => choice.label)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {choices.map((choice) => (
                    <SelectItem key={choice.value} value={choice.value}>
                      {choice.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </TreeSettings>
      )}
      {tree.isError ? (
        <EmptyState frame="dashed" role="alert">
          Ascendancy tree could not be loaded.{" "}
          <Button onClick={() => void tree.refetch()}>Retry</Button>
        </EmptyState>
      ) : !tree.data || !selected ? (
        <EmptyState frame="dashed" role="status">
          Loading ascendancy tree…
        </EmptyState>
      ) : (
        <TreeMap
          {...searchOptions}
          key={selected.data}
          data={tree.data}
          nodes={tree.data.nodes
            .filter(
              (node) =>
                nodes.includes(node.id) ||
                (node.baseId !== undefined && nodes.includes(node.baseId))
            )
            .map((node) => node.id)}
          label={selected.label}
          version={version}
          jewels={[]}
          weaponSets={remappedWeaponSets}
          mode="ascendancy"
          artworkUrl={selected.art}
        />
      )}
    </div>
  )
}
