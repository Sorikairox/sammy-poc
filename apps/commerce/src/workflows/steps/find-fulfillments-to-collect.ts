import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { assertCanHandOver, listPickupOrders } from "../../lib/pickup-orders"
import { MESSAGES } from "../../lib/messages"

/** Empty when the buyer has everything already. */
export const findFulfillmentsToCollectStep = createStep(
  "find-fulfillments-to-collect",
  async ({ order_id }: { order_id: string }, { container }) => {
    const [
      [pickup],
      {
        data: [order],
      },
    ] = await Promise.all([
      listPickupOrders(container, { order_id }),
      container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order",
        fields: ["fulfillments.id", "fulfillments.canceled_at", "fulfillments.delivered_at"],
        filters: { id: order_id },
      }),
    ])
    assertCanHandOver(pickup)
    if (!pickup.isAllPrepared) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        MESSAGES.notAllReady.ja
      )
    }
    return new StepResponse(
      (order?.fulfillments ?? []).flatMap((fulfillment) =>
        fulfillment && !fulfillment.canceled_at && !fulfillment.delivered_at
          ? [fulfillment.id]
          : []
      )
    )
  }
)
