import { calculateCommission } from "@sammy/commission"
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { callPlatform } from "../../../../../lib/platform-api"
import { listPickupOrders } from "../../../../../lib/pickup-orders"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [order] = await listPickupOrders(req.scope, { order_id: req.params.id })
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Not a pickup order")
  }
  // Asked every time: a refund can wait for the shop's balance, and fail weeks later.
  const refund =
    (order.status === "cancelled" || order.isRefunded) && order.paymentId
      ? await callPlatform<{ status: string }>(
          "GET",
          `/payments/${encodeURIComponent(order.paymentId)}/refund`
        ).then(
          ({ status }) => status,
          () => "unknown"
        )
      : null
  res.json({
    buyer_name: order.buyerName,
    pickup_at: order.pickupAt,
    currency: order.currency,
    commission: calculateCommission(order.lines),
    refund,
  })
}
