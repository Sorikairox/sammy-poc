import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { listPickupOrders } from "../../../lib/pickup-orders"

/** Orders nobody came for would stay on the counter's screen forever. */
const DAYS_KEPT = 7

/** What is still to prepare or to hand over, the next pickup first. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const since = new Date(Date.now() - DAYS_KEPT * 24 * 60 * 60 * 1000)
  const orders = await listPickupOrders(
    req.scope,
    { pickup_at: { $gte: since } },
    { take: null, order: { pickup_at: "ASC", placed_at: "ASC" } }
  )
  res.json({
    orders: orders
      .filter(
        (order) =>
          order.status !== "cancelled" &&
          !order.isRefunded &&
          !(order.status === "collected" && order.isAllPrepared)
      )
      .map((order) => ({
        id: order.orderId,
        display_id: order.displayId,
        buyer_name: order.buyerName,
        pickup_at: order.pickupAt,
        is_paid: order.isPaid,
        is_ready: order.isAllPrepared,
        items: order.lines.map(({ name, quantity }) => ({ name, quantity })),
      })),
  })
}
