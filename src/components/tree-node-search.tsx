import { startTransition, useCallback, useEffect, useState } from "react"
import type { TreeNode } from "../../shared/tree-render-model"
import { TreeSearch } from "./tree-search"
import type { TreeSearchOptions } from "./tree-search"
import { useTreeSearch } from "./use-tree-search"

/** Input state stays outside the SVG renderer so typing never redraws the tree. */
export function TreeNodeSearch({
  nodes,
  onResultsChange,
  initialQuery = "",
  onQuerySync,
  ...props
}: TreeSearchOptions & {
  nodes: TreeNode[]
  onResultsChange: (results: TreeNode[]) => void
  onSelect: (node: TreeNode) => void
  artwork?: Record<string, string>
  initialQuery?: string
  onQuerySync?: (query: string) => void
}) {
  const [query, setQuery] = useState(initialQuery)
  useEffect(() => {
    setQuery((current) =>
      current.trim() === initialQuery ? current : initialQuery
    )
  }, [initialQuery])
  const handleQueryChange = useCallback(
    (next: string) => {
      setQuery(next)
      if (onQuerySync) {
        startTransition(() => onQuerySync(next))
      }
    },
    [onQuerySync]
  )
  const { results, searching } = useTreeSearch(nodes, query)
  useEffect(() => {
    startTransition(() => onResultsChange(results))
  }, [results, onResultsChange])
  return (
    <TreeSearch
      {...props}
      query={query}
      onQueryChange={handleQueryChange}
      results={results}
      searching={searching}
      defaultOpen={Boolean(initialQuery.trim())}
    />
  )
}
