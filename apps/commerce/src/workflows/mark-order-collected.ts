import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  acquireLockStep,
  markOrderFulfillmentAsDeliveredWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import { findFulfillmentsToCollectStep } from "./steps/find-fulfillments-to-collect"

/**
 * The buyer picked up one of the order's fulfillments. Returns how many are
 * left, because workflows can't loop: run it until that is zero. There is only
 * one, unless the shop prepared the order in parts.
 */
export const markOrderCollectedWorkflow = createWorkflow(
  "mark-order-collected",
  function (input: { order_id: string }) {
    // Not the order's id: Medusa's own workflow locks that one.
    const lock = transform({ input }, ({ input }) => ({
      key: `mark-order-collected:${input.order_id}`,
      timeout: 10,
      ttl: 30,
    }))
    acquireLockStep(lock)

    const ids = findFulfillmentsToCollectStep({ order_id: input.order_id })

    when({ ids }, ({ ids }) => ids.length > 0).then(() => {
      const fulfillmentId = transform({ ids }, ({ ids }) => ids[0])
      markOrderFulfillmentAsDeliveredWorkflow.runAsStep({
        input: { orderId: input.order_id, fulfillmentId },
      })
    })

    releaseLockStep({ key: lock.key })
    return new WorkflowResponse(
      transform({ ids }, ({ ids }) => Math.max(0, ids.length - 1))
    )
  }
)
