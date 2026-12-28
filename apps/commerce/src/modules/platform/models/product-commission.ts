import { model } from "@medusajs/framework/utils"

/** The platform's part of the margin on a product. The shop chooses it. */
const ProductCommission = model
  .define("product_commission", {
    id: model.id({ prefix: "pcom" }).primaryKey(),
    product_id: model.text().unique(),
    /** Basis points: 500 is 5%. */
    rate_bps: model.number(),
  })
  .checks([
    {
      name: "CK_product_commission_rate_bps",
      expression: (columns) =>
        `${columns.rate_bps} >= 300 AND ${columns.rate_bps} <= 10000`,
    },
  ])

export default ProductCommission
