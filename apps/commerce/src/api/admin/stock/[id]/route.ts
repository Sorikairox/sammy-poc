import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { setStockWorkflow } from "../../../../workflows/set-stock"
import type { SetStockSchema } from "./validators"

export async function POST(
  req: AuthenticatedMedusaRequest<SetStockSchema>,
  res: MedusaResponse
) {
  const { result: stock } = await setStockWorkflow(req.scope).run({
    input: { variant_id: req.params.id, ...req.validatedBody },
  })
  res.json({ id: req.params.id, stock })
}
