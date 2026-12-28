import {
  isValidCommissionRate,
  MINIMUM_COMMISSION_RATE_BPS,
} from "@sammy/commission"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import type { SetProductCommissionInput } from "../set-product-commission"

export const validateProductCommissionStep = createStep(
  "validate-product-commission",
  async (input: SetProductCommissionInput, { container }) => {
    if (!isValidCommissionRate(input.rate_bps)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `The commission must be between ${MINIMUM_COMMISSION_RATE_BPS / 100}% and 100%`
      )
    }
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["id"],
      filters: { product_id: input.product_id },
    })
    if (!variants.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
    }
    const own = new Set(variants.map(({ id }) => id))
    if (input.costs.some(({ variant_id }) => !own.has(variant_id))) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A cost names a variant of another product"
      )
    }
    return new StepResponse()
  }
)
