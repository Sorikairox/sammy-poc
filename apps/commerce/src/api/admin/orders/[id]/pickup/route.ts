import { calculateCommission } from "@sammy/commission"
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listPickupOrders } from "../../../../../lib/pickup-orders"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [order] = await listPickupOrders(req.scope, { order_id: req.params.id })
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Not a pickup order")
  }
  res.json({
    buyer_name: order.buyerName,
    pickup_at: order.pickupAt,
    currency: order.currency,
    commission: calculateCommission(order.lines),
  })
}
