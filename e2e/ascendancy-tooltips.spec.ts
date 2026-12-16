import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import type { TreeNode } from "../shared/tree-render-model"

const base = {
  x: 0,
  y: 0,
  keystone: false,
  ascendancy: "Deadeye",
  start: false,
  icon: "",
}

/** Serve one isolated Deadeye node so its hit target sits at the centre. */
async function openNode(page: Page, node: TreeNode) {
  await page.route("**/ascendancies-v1/*/deadeye.json", (route) =>
    route.fulfill({ json: { nodes: [node], edges: [] } })
  )
  await page.setViewportSize({ width: 1440, height: 844 })
  await page.goto("/trees/ascendancies?ascendancy=Deadeye")
  await page.locator(`[data-node="${node.id}"]`).hover()
  // Holding Alt keeps the tooltip up and lets the pointer enter it.
  await page.keyboard.down("Alt")
  const tooltip = page.locator("[data-inspection-tooltip=true]").first()
  await expect(tooltip).toBeVisible()
  return tooltip
}

test("a choose-one ascendancy node lists its named choices", async ({
  page,
}) => {
  const tooltip = await openNode(page, {
    ...base,
    id: "42416",
    name: "Projectile Proximity Specialisation",
    notable: true,
    stats: [],
    options: [
      "Far Shot\nProjectiles deal more Hit damage far away",
      "Point Blank\nProjectiles deal more Hit damage up close",
    ],
  })
  await expect(tooltip).toContainText("Choose one:")
  const options = tooltip.getByRole("list", { name: "Available options" })
  await expect(options.getByRole("listitem")).toHaveCount(2)
  await expect(options.getByRole("listitem").first()).toContainText("Far Shot")
})

test("an ascendancy start node says it grants nothing", async ({ page }) => {
  const tooltip = await openNode(page, {
    ...base,
    id: "46990",
    name: "Deadeye",
    notable: false,
    stats: [],
    ascendancyStart: true,
  })
  await expect(tooltip).toContainText("Ascendancy starting point")
})

test("a granted skill opens its details and links to its page", async ({
  page,
}) => {
  const tooltip = await openNode(page, {
    ...base,
    id: "59913",
    name: "Called Shots",
    notable: true,
    stats: ["Grants Skill: Called Shots"],
  })
  await tooltip
    .getByRole("button", { name: "Called Shots. Show skill details" })
    .hover()
  const skill = page.locator('[data-tooltip-kind="skill"]')
  await expect(skill).toBeVisible()
  await expect(
    skill.getByRole("link", { name: "View skill page" })
  ).toHaveAttribute("href", /^\/gems\/called-shots/)
})

test("keywords in a held passive tooltip explain themselves", async ({
  page,
}) => {
  const tooltip = await openNode(page, {
    ...base,
    id: "30",
    name: "Gathering Winds",
    notable: true,
    stats: ["Gain Tailwind on Skill use"],
  })
  const keyword = tooltip.locator('[data-slot="gem-keyword"]', {
    hasText: "Tailwind",
  })
  await keyword.hover()
  await expect(
    page.locator('[data-tooltip-kind="keyword"]').getByRole("link", {
      name: /View connected/,
    })
  ).toBeVisible()
})
