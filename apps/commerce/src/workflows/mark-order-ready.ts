import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  acquireLockStep,
  createOrderFulfillmentWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import { findItemsToPrepareStep } from "./steps/find-items-to-prepare"

/** Everything left in the order is ready at the counter. Doing it again changes nothing. */
export const markOrderReadyWorkflow = createWorkflow(
  "mark-order-ready",
  function (input: { order_id: string; created_by: string }) {
    // Not the order's id: Medusa's own workflow locks that one.
    const lock = transform({ input }, ({ input }) => ({
      key: `mark-order-ready:${input.order_id}`,
      timeout: 10,
      ttl: 30,
    }))
    acquireLockStep(lock)

    const toPrepare = findItemsToPrepareStep({ order_id: input.order_id })

    when({ toPrepare }, ({ toPrepare }) => !!toPrepare).then(() => {
      // The location is the pickup option's own.
      createOrderFulfillmentWorkflow.runAsStep({
        input: {
          order_id: input.order_id,
          created_by: input.created_by,
          shipping_option_id: toPrepare.shipping_option_id,
          items: toPrepare.items,
        },
      })
    })

    releaseLockStep({ key: lock.key })
    return new WorkflowResponse(input.order_id)
  }
)
