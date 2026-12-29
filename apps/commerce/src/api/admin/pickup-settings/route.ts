import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { callPlatform } from "../../../lib/platform-api"
import type { PickupSettingsSchema } from "./validators"

/** The API keeps them, next to the opening hours: it works out the pickup times. */
type PickupSettings = { nextDayPickup: boolean }

const toResponse = ({ nextDayPickup }: PickupSettings): PickupSettingsSchema => ({
  next_day_pickup: nextDayPickup,
})

export async function GET(_: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json(toResponse(await callPlatform("GET", "/pickup-settings")))
}

export async function POST(
  req: AuthenticatedMedusaRequest<PickupSettingsSchema>,
  res: MedusaResponse
) {
  const settings: PickupSettings = { nextDayPickup: req.validatedBody.next_day_pickup }
  res.json(toResponse(await callPlatform("POST", "/pickup-settings", settings)))
}
