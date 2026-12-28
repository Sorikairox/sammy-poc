import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { callPlatform } from "../../../lib/platform-api"

export async function GET(_: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json(await callPlatform("GET", "/payment-account"))
}
