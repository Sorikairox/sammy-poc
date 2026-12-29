import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

const LAYOUTS = {
  sidebar: {
    "core:Searchbar": { order: -2 },
    "core:nav:/counter": { order: -1 },
    // The dashboard has the stock.
    "core:nav:/inventory": { hidden: true },
    // These do nothing here: buyers belong to the platform, and orders don't
    // go through Medusa's checkout, which is what applies promotions.
    "core:nav:/customers": { hidden: true },
    "core:nav:/promotions": { hidden: true },
  },
  "product.details": { "widget:product-stock": { order: -1 } },
}

/**
 * Runs once per tenant schema. Only changes the defaults: shop owners can bring
 * everything back by customizing the menu, and a layout they saved is left alone.
 */
export default async function simplifyAdmin({
  container,
}: {
  container: MedusaContainer
}) {
  const settings = container.resolve(Modules.SETTINGS)
  for (const [zone, widgets] of Object.entries(LAYOUTS)) {
    if (!(await settings.getSystemDefaultLayoutConfiguration(zone))) {
      await settings.setSystemDefaultLayoutConfiguration(zone, { widgets })
    }
  }
}
