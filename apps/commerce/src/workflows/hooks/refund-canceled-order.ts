import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { callPlatform } from "../../lib/platform-api"
import { PLATFORM_MODULE } from "../../modules/platform"
import type PlatformModuleService from "../../modules/platform/service"

/**
 * Gives the buyer the money back. This runs last, and a failure undoes the
 * cancellation: no order is cancelled while we know its buyer isn't refunded.
 * Cancelling again is safe, because the API refunds a payment once.
 */
cancelOrderWorkflow.hooks.orderCanceled(async ({ order }, { container }) => {
  const [pickup] = await container
    .resolve<PlatformModuleService>(PLATFORM_MODULE)
    .listPickupOrders({ order_id: order.id })
  if (!pickup?.payment_id) {
    return new StepResponse()
  }
  try {
    await callPlatform(
      "POST",
      `/payments/${encodeURIComponent(pickup.payment_id)}/refund`
    )
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Order ${order.id} couldn't be refunded`, error as Error)
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "返金を確認できなかったため、注文はキャンセルされていません。もう一度キャンセルしてください。二重に返金されることはありません。"
    )
  }
  return new StepResponse()
})
