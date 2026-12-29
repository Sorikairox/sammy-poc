import type { MedusaContainer } from "@medusajs/framework/types"
import { trackStockWorkflow } from "../workflows/track-stock"

/** Until now, these never ran out. Enough to keep selling until the shop counts them. */
const STARTING_STOCK = 100

/** Runs once per tenant schema, for products from before every product had a stock. */
export default async function trackAllStock({
  container,
}: {
  container: MedusaContainer
}) {
  await trackStockWorkflow(container).run({
    input: { starting_stock: STARTING_STOCK },
  })
}
