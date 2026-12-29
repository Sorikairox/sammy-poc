import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  createProductVariantsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import { trackStockWorkflow } from "../track-stock"

type Variants = { product_variants: { id: string }[] }

/**
 * Medusa's own forms leave tracking off by default, and can turn it off. New
 * products start at zero: the shop says how many there are before selling them.
 */
const track = async (
  { product_variants }: Variants,
  { container }: { container: Parameters<typeof trackStockWorkflow>[0] }
) => {
  if (product_variants.length) {
    await trackStockWorkflow(container).run({
      input: {
        variant_ids: product_variants.map(({ id }) => id),
        starting_stock: 0,
      },
    })
  }
  return new StepResponse()
}

createProductVariantsWorkflow.hooks.productVariantsCreated(track)
updateProductVariantsWorkflow.hooks.productVariantsUpdated(track)
