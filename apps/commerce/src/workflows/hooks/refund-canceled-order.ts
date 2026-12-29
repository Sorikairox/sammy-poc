import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { refundPickupPayment } from "../../lib/platform-api"
import { PLATFORM_MODULE } from "../../modules/platform"
import type PlatformModuleService from "../../modules/platform/service"
import { MESSAGES } from "../../lib/messages"

/**
 * Makes sure the buyer has the money back. Medusa refunds the payments it knows
 * of (see modules/shop-payment) but only logs it when that fails. This runs last,
 * and a failure undoes the cancellation. Cancelling again is safe, because the
 * API refunds a payment once.
 */
cancelOrderWorkflow.hooks.orderCanceled(async ({ order }, { container }) => {
  const [pickup] = await container
    .resolve<PlatformModuleService>(PLATFORM_MODULE)
    .listPickupOrders({ order_id: order.id })
  if (!pickup?.payment_id) {
    return new StepResponse()
  }
  const {
    data: [{ payment_collections: collections }],
  } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: [
      "payment_collections.captured_amount",
      "payment_collections.refunded_amount",
    ],
    filters: { id: order.id },
  })
  const sumOf = (field: "captured_amount" | "refunded_amount") =>
    (collections ?? []).reduce((sum, c) => sum + Number(c?.[field] ?? 0), 0)

  try {
    if (sumOf("refunded_amount") < sumOf("captured_amount")) {
      throw new Error("Medusa's refund failed, see above")
    }
    // Cancelled before the payment was recorded here, or even taken.
    if (!sumOf("captured_amount")) {
      await refundPickupPayment(pickup.payment_id)
    }
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Order ${order.id} couldn't be refunded`, error as Error)
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      MESSAGES.refundUnconfirmed.ja
    )
  }
  return new StepResponse()
})
