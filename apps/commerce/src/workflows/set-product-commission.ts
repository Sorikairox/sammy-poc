import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { saveProductCommissionStep } from "./steps/save-product-commission"
import { saveVariantCostsStep } from "./steps/save-variant-costs"
import { validateProductCommissionStep } from "./steps/validate-product-commission"

export type SetProductCommissionInput = {
  product_id: string
  rate_bps: number
  costs: { variant_id: string; cost: number }[]
}

export const setProductCommissionWorkflow = createWorkflow(
  "set-product-commission",
  function (input: SetProductCommissionInput) {
    validateProductCommissionStep(input)
    const id = saveProductCommissionStep({
      product_id: input.product_id,
      rate_bps: input.rate_bps,
    })
    saveVariantCostsStep(input.costs)
    return new WorkflowResponse(id)
  }
)
