import { createFileRoute } from "@tanstack/react-router"
import dataRelease from "../../shared/data-release.json"
import { TreePage } from "../components/tree-page"
import { shareMeta } from "../lib/share-meta"
import { validateStaticTreeSearch } from "../lib/tree-search"
import { treeShares } from "../lib/tree-share"

export const Route = createFileRoute("/trees/atlas")({
  validateSearch: validateStaticTreeSearch,
  head: () =>
    shareMeta({
      ...treeShares.atlas,
      image: `/og/trees/atlas?v=${dataRelease.releases.atlas}`,
    }),
  component: () => <TreePage type="atlas" />,
})
