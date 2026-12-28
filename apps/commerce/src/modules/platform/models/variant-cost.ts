import { model } from "@medusajs/framework/utils"

/** What a variant costs the shop to make. Medusa has no field for this. */
const VariantCost = model
  .define("variant_cost", {
    id: model.id({ prefix: "vcost" }).primaryKey(),
    variant_id: model.text().unique(),
    /** In the currency's minor unit, unlike Medusa's own prices. */
    cost: model.number(),
  })
  .checks([
    {
      name: "CK_variant_cost_cost",
      expression: (columns) => `${columns.cost} >= 0`,
    },
  ])

export default VariantCost
