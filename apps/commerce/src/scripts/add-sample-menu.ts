import {
  SUGGESTED_COMMISSION_RATE_BPS,
  toMinorUnits,
} from "@sammy/commission"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createProductCategoriesWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { getShop, STANDARD_TAX_TYPE } from "../lib/shop"
import { setProductCommissionWorkflow } from "../workflows/set-product-commission"
import { setStockWorkflow } from "../workflows/set-stock"

const SAMPLE_STOCK = 20

type SampleItem = {
  name: string
  description: string
  category: string
  price: number
  cost: number
  standardTax?: boolean
}

/** For trying a shop out: `pnpm tenant menu <slug>`. Does nothing once the shop has products. */
export default async function addSampleMenu({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const items: SampleItem[] = JSON.parse(process.env.SAMPLE_MENU ?? "[]")

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id"],
  })
  if (products.length || !items.length) {
    logger.info("Nothing to add: the shop has products, or its profile no sample menu.")
    return
  }

  const shop = await getShop(container)
  const { result: categories } = await createProductCategoriesWorkflow(
    container
  ).run({
    input: {
      product_categories: [...new Set(items.map((item) => item.category))].map(
        (name) => ({ name, is_active: true })
      ),
    },
  })
  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })

  const { data: types } = await query.graph({
    entity: "product_type",
    fields: ["id"],
    filters: { value: STANDARD_TAX_TYPE },
  })

  for (const item of items) {
    const {
      result: [product],
    } = await createProductsWorkflow(container).run({
      input: {
        products: [
          {
            title: item.name,
            description: item.description,
            status: "published",
            type_id: item.standardTax ? types[0]?.id : undefined,
            shipping_profile_id: profiles[0].id,
            category_ids: categories
              .filter(({ name }) => name === item.category)
              .map(({ id }) => id),
            sales_channels: [{ id: shop.salesChannelId }],
            options: [{ title: "サイズ", values: ["レギュラー"] }],
            variants: [
              {
                title: "レギュラー",
                options: { サイズ: "レギュラー" },
                prices: [{ currency_code: shop.currency, amount: item.price }],
              },
            ],
          },
        ],
      },
    })
    await setProductCommissionWorkflow(container).run({
      input: {
        product_id: product.id,
        rate_bps: SUGGESTED_COMMISSION_RATE_BPS,
        costs: [
          {
            variant_id: product.variants[0].id,
            cost: toMinorUnits(item.cost, shop.currency),
          },
        ],
      },
    })
    await setStockWorkflow(container).run({
      input: { variant_id: product.variants[0].id, available: SAMPLE_STOCK },
    })
  }
  logger.info(`Added ${items.length} items to the menu.`)
}
