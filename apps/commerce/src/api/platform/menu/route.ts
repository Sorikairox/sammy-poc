import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getMenu } from "../../../lib/menu"
import { getShop } from "../../../lib/shop"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const variants = await getMenu(req.scope, await getShop(req.scope))
  res.json({
    items: variants
      .filter(({ notOnMenu }) => !notOnMenu)
      .map((variant) => ({
        id: variant.id,
        name: variant.name,
        description: variant.description,
        category: variant.category,
        price: variant.price,
        cost: variant.cost,
        taxRateBps: variant.taxRateBps,
        commissionRateBps: variant.commissionRateBps,
        stock: variant.stock,
      })),
  })
}
