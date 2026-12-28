import { calculateEarnings, stripeCardFee } from "@sammy/commission"
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listPickupOrders } from "../../../../../lib/pickup-orders"
import { getShop } from "../../../../../lib/shop"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [[order], shop] = await Promise.all([
    listPickupOrders(req.scope, { order_id: req.params.id }),
    getShop(req.scope),
  ])
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Not a pickup order")
  }
  res.json({
    buyer_name: order.buyerName,
    pickup_at: order.pickupAt,
    currency: order.currency,
    earnings: calculateEarnings(order.lines, stripeCardFee(shop.country)),
  })
}
