import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listPickupOrders } from "../../../lib/pickup-orders"
import { getShop } from "../../../lib/shop"
import { placePickupOrderWorkflow } from "../../../workflows/place-pickup-order"
import type { FindOrdersSchema, PlaceOrderSchema } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const filters = req.validatedQuery as FindOrdersSchema
  res.json({ orders: await listPickupOrders(req.scope, filters) })
}

export async function POST(
  req: MedusaRequest<PlaceOrderSchema>,
  res: MedusaResponse
) {
  const order = req.validatedBody
  await placePickupOrderWorkflow(req.scope).run({
    input: { shop: await getShop(req.scope), order },
  })
  const [stored] = await listPickupOrders(req.scope, {
    buyer_id: order.buyerId,
    request_id: order.requestId,
  })
  res.json({ order: stored })
}
