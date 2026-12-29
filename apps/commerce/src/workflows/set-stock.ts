import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { type SetStockInput, setStockStep } from "./steps/set-stock"

/** Returns how many are left to sell. */
export const setStockWorkflow = createWorkflow(
  "set-stock",
  function (input: SetStockInput) {
    return new WorkflowResponse(setStockStep(input))
  }
)
