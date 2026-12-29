import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

const ZONE = "order.details"

/**
 * Runs once per tenant schema. Medusa puts our widgets below its own sections,
 * and only a page's default layout can change that. Shop owners can still
 * rearrange the page, so a layout they saved already is left alone.
 */
export default async function showReadyButtonFirst({
  container,
}: {
  container: MedusaContainer
}) {
  const settings = container.resolve(Modules.SETTINGS)
  if (await settings.getSystemDefaultLayoutConfiguration(ZONE)) {
    return
  }
  await settings.setSystemDefaultLayoutConfiguration(ZONE, {
    widgets: { "widget:order-ready": { order: -1 } },
  })
}
