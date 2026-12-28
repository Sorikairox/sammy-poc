import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

/** The product type shop owners give to what isn't food or a soft drink, to tax it at the standard rate. */
export const STANDARD_TAX_TYPE = "標準税率（酒類・雑貨など）"

export type Shop = {
  regionId: string
  /** Lower case, as Medusa stores it. */
  currency: string
  /** Lower case. */
  country: string
  salesChannelId: string
}

/** An instance serves one shop: one store, one region, one country. */
export async function getShop(container: MedusaContainer): Promise<Shop> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [
    {
      data: [store],
    },
    {
      data: [region],
    },
  ] = await Promise.all([
    query.graph({ entity: "store", fields: ["default_sales_channel_id"] }),
    query.graph({
      entity: "region",
      fields: ["id", "currency_code", "countries.iso_2"],
      pagination: { take: 1, order: { created_at: "ASC" } },
    }),
  ])
  const country = region?.countries?.[0]?.iso_2
  if (!store?.default_sales_channel_id || !country) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The shop needs a region with a country, and a default sales channel"
    )
  }
  return {
    regionId: region.id,
    currency: region.currency_code,
    country,
    salesChannelId: store.default_sales_channel_id,
  }
}
