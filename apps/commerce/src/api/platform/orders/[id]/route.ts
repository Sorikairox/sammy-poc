import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { listPickupOrders } from "../../../../lib/pickup-orders"
import type { FindOrdersSchema } from "../../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { buyer_id } = req.validatedQuery as FindOrdersSchema
  const [order] = await listPickupOrders(req.scope, {
    id: req.params.id,
    buyer_id,
  })
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  }
  res.json({ order })
}
