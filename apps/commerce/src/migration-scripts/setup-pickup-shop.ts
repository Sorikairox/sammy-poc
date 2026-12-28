import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createProductTypesWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRatesWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { STANDARD_TAX_TYPE } from "../lib/shop"

function required(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is required to provision a tenant`)
  }
  return value
}

/**
 * Runs once per tenant schema, as part of `medusa db:migrate`.
 *
 * Leaves the tenant with a store, one region, the shop as its only location and
 * a single free "pickup" option. There is deliberately no delivery option.
 */
export default async function setupPickupShop({
  container,
}: {
  container: MedusaContainer
}) {
  const name = required("TENANT_NAME")
  const currency = required("TENANT_CURRENCY").toLowerCase()
  const country = required("TENANT_COUNTRY").toLowerCase()

  // Takeaway food has a reduced rate in Japan. Alcohol and goods don't.
  const taxRate = Number(required("TENANT_TAX_RATE"))
  const standardTaxRate = process.env.TENANT_STANDARD_TAX_RATE

  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const {
    result: [salesChannel],
  } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: "オンライン注文" }] },
  })

  const {
    result: [apiKey],
  } = await createApiKeysWorkflow(container).run({
    input: {
      api_keys: [{ title: "Platform API", type: "publishable", created_by: "" }],
    },
  })
  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: apiKey.id, add: [salesChannel.id] },
  })

  await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name,
          // Menu prices are what buyers pay. Medusa keeps this per currency and
          // per region: which one counts depends on how a price was entered.
          supported_currencies: [
            {
              currency_code: currency,
              is_default: true,
              is_tax_inclusive: true,
            },
          ],
          default_sales_channel_id: salesChannel.id,
        },
      ],
    },
  })

  await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name,
          currency_code: currency,
          countries: [country],
          is_tax_inclusive: true,
          payment_providers: ["pp_system_default"],
        },
      ],
    },
  })
  const {
    result: [taxRegion],
  } = await createTaxRegionsWorkflow(container).run({
    input: [
      {
        country_code: country,
        provider_id: "tp_system",
        default_tax_rate: { name: "軽減税率", code: "default", rate: taxRate },
      },
    ],
  })

  if (standardTaxRate) {
    const {
      result: [standard],
    } = await createProductTypesWorkflow(container).run({
      input: { product_types: [{ value: STANDARD_TAX_TYPE }] },
    })
    await createTaxRatesWorkflow(container).run({
      input: [
        {
          tax_region_id: taxRegion.id,
          name: "標準税率",
          code: "standard",
          rate: Number(standardTaxRate),
          rules: [{ reference: "product_type", reference_id: standard.id }],
        },
      ],
    })
  }

  const {
    result: [shop],
  } = await createStockLocationsWorkflow(container).run({
    input: { locations: [{ name }] },
  })
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: shop.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
  })

  const pickup = await fulfillment.createFulfillmentSets({
    name: `${name} 店頭受け取り`,
    type: "pickup",
    service_zones: [
      { name: "店舗", geo_zones: [{ type: "country", country_code: country }] },
    ],
  })
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: shop.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: pickup.id },
  })

  // Created by one of Medusa's own migration scripts.
  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "店頭受け取り",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: pickup.service_zones[0].id,
        shipping_profile_id: profiles[0].id,
        type: {
          label: "店頭受け取り",
          description: "カウンターで商品をお受け取りください。",
          code: "pickup",
        },
        prices: [{ currency_code: currency, amount: 0 }],
        rules: [
          { attribute: "enabled_in_store", value: "true", operator: "eq" },
          { attribute: "is_return", value: "false", operator: "eq" },
        ],
      },
    ],
  })

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: shop.id, add: [salesChannel.id] },
  })
}
