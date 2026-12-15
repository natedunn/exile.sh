import { createFileRoute } from "@tanstack/react-router"
import dataRelease from "../../shared/data-release.json"
import { TreePage } from "../components/tree-page"
import { shareMeta } from "../lib/share-meta"
import { validateAscendancySearch } from "../lib/tree-search"
import { treeShares } from "../lib/tree-share"

export const Route = createFileRoute("/trees/ascendancies")({
  validateSearch: validateAscendancySearch,
  head: () =>
    shareMeta({
      ...treeShares.ascendancies,
      image: `/og/trees/ascendancies?v=${dataRelease.releases.trees}`,
    }),
  component: () => <TreePage type="ascendancy" />,
})
