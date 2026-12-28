import { stripeCardFee } from "@sammy/commission"
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { getMenu } from "../../../../../lib/menu"
import { getShop } from "../../../../../lib/shop"
import { setProductCommissionWorkflow } from "../../../../../workflows/set-product-commission"
import type { SetCommissionSchema } from "./validators"

async function respond(req: AuthenticatedMedusaRequest<any>, res: MedusaResponse) {
  const shop = await getShop(req.scope)
  const variants = await getMenu(req.scope, shop, req.params.id)
  res.json({
    currency: shop.currency.toUpperCase(),
    card_fee: stripeCardFee(shop.country),
    rate_bps: variants[0]?.commissionRateBps ?? null,
    variants: variants.map(({ id, title, price, cost, taxRateBps, notOnMenu }) => ({
      id,
      title,
      price,
      cost,
      tax_rate_bps: taxRateBps,
      not_on_menu: notOnMenu,
    })),
  })
}

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await respond(req, res)
}

export async function POST(
  req: AuthenticatedMedusaRequest<SetCommissionSchema>,
  res: MedusaResponse
) {
  await setProductCommissionWorkflow(req.scope).run({
    input: { product_id: req.params.id, ...req.validatedBody },
  })
  await respond(req, res)
}
