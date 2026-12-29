import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PLATFORM_MODULE } from "../../modules/platform"
import type PlatformModuleService from "../../modules/platform/service"

type UnpaidOrder = { order_id: string; payment_id: string; amount: number }

/** Nothing when the payment is recorded already, or the order was cancelled first. */
export const findUnpaidOrderStep = createStep(
  "find-unpaid-order",
  async ({ id }: { id: string }, { container }) => {
    const [pickup] = await container
      .resolve<PlatformModuleService>(PLATFORM_MODULE)
      .listPickupOrders({ id })
    if (!pickup?.payment_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
    }
    const {
      data: [order],
    } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order",
      fields: ["id", "status", "total", "payment_collections.id"],
      filters: { id: pickup.order_id },
    })
    const isUnpaid =
      order && order.status !== "canceled" && !order.payment_collections?.length
    return new StepResponse(
      (isUnpaid
        ? {
            order_id: order.id,
            payment_id: pickup.payment_id,
            amount: Number(order.total),
          }
        : null) as UnpaidOrder
    )
  }
)
