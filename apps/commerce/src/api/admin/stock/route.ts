import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { getMenu } from "../../../lib/menu"
import { getShop } from "../../../lib/shop"

/** Every product with how many are left, whether it is on the menu or not. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const variants = await getMenu(req.scope, await getShop(req.scope))
  res.json({
    items: variants.map((variant) => ({
      id: variant.id,
      product_id: variant.productId,
      name: variant.name,
      category: variant.category,
      stock: variant.stock,
      not_on_menu: variant.notOnMenu,
    })),
  })
}
