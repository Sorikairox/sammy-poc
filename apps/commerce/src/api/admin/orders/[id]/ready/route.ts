import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { markOrderReadyWorkflow } from "../../../../../workflows/mark-order-ready"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await markOrderReadyWorkflow(req.scope).run({
    input: { order_id: req.params.id, created_by: req.auth_context.actor_id },
  })
  res.json({ id: result })
}
