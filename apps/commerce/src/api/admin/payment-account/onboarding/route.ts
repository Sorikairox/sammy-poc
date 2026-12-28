import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { callPlatform } from "../../../../lib/platform-api"

/** Changes nothing in Medusa: the account is Stripe's, and only the API may talk to Stripe. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [owner],
  } = await query.graph(
    {
      entity: "user",
      fields: ["email"],
      filters: { id: req.auth_context.actor_id },
    },
    { throwIfKeyNotFound: true }
  )
  res.json(
    await callPlatform("POST", "/payment-account/onboarding", {
      ownerEmail: owner.email,
      returnUrl: `${process.env.ADMIN_URL}/app/settings/payments`,
    })
  )
}
