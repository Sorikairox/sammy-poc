import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { recordPaymentWorkflow } from "../../../../../workflows/record-payment"

/** The platform took the money. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await recordPaymentWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json({ id: req.params.id })
}
