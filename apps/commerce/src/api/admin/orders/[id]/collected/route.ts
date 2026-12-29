import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { markOrderCollectedWorkflow } from "../../../../../workflows/mark-order-collected"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = { order_id: req.params.id }
  let left: number
  do {
    ;({ result: left } = await markOrderCollectedWorkflow(req.scope).run({ input }))
  } while (left > 0)
  res.json({ id: req.params.id })
}
