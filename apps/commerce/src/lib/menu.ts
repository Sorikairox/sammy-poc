import { toMinorUnits } from "@sammy/commission"
import type {
  CalculatedPriceSet,
  ItemTaxLineDTO,
  MedusaContainer,
} from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  getVariantAvailability,
  Modules,
  QueryContext,
} from "@medusajs/framework/utils"
import { PLATFORM_MODULE } from "../modules/platform"
import type PlatformModuleService from "../modules/platform/service"
import type { Shop } from "./shop"

/** Why a variant isn't on the menu, or `null` when it is. */
export type NotOnMenu =
  | "commission"
  | "cost"
  | "price"
  | "tax"
  | "unpublished"
  | "sold-out"
  | null

export type MenuVariant = {
  id: string
  productId: string
  title: string
  name: string
  description: string
  category: string
  /** All amounts in minor units. The price is what the buyer pays, tax included. */
  price: number | null
  cost: number | null
  taxRateBps: number | null
  commissionRateBps: number | null
  /** How many are left to sell. */
  stock: number
  notOnMenu: NotOnMenu
}

/**
 * The shop's products with everything the platform needs to sell them. A variant
 * that lacks its cost, price or tax rate stays off the menu: guessing any of
 * them would make the commission wrong.
 */
export async function getMenu(
  container: MedusaContainer,
  shop: Shop,
  productId?: string
): Promise<MenuVariant[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "description",
      "status",
      "type_id",
      "categories.name",
      "sales_channels.id",
      "variants.id",
      "variants.title",
      "variants.variant_rank",
      "variants.created_at",
      "variants.calculated_price.*",
    ],
    filters: productId ? { id: productId } : {},
    context: {
      variants: {
        calculated_price: QueryContext({
          region_id: shop.regionId,
          currency_code: shop.currency,
        }),
      },
    },
    pagination: { order: { created_at: "ASC" } },
  })
  if (!products.length) {
    return []
  }

  for (const { variants } of products) {
    variants.sort(
      (a, b) =>
        (a.variant_rank ?? 0) - (b.variant_rank ?? 0) ||
        +new Date(a.created_at) - +new Date(b.created_at)
    )
  }

  const productIds = products.map(({ id }) => id)
  const variantIds = products.flatMap(({ variants }) =>
    variants.map(({ id }) => id)
  )
  const [commissions, costs, taxLines, availability] = await Promise.all([
    platform.listProductCommissions({ product_id: productIds }, { take: null }),
    platform.listVariantCosts({ variant_id: variantIds }, { take: null }),
    // Asked per product, because a shop can tax some differently, such as alcohol.
    container.resolve(Modules.TAX).getTaxLines(
      products.map(({ id, type_id }) => ({
        id,
        product_id: id,
        product_type_id: type_id ?? undefined,
        quantity: 1,
        currency_code: shop.currency,
      })),
      { address: { country_code: shop.country } }
    ) as Promise<ItemTaxLineDTO[]>,
    getVariantAvailability(query, {
      variant_ids: variantIds,
      sales_channel_id: shop.salesChannelId,
    }),
  ])

  const commissionOf = new Map(
    commissions.map((row) => [row.product_id, row.rate_bps])
  )
  const costOf = new Map(costs.map((row) => [row.variant_id, row.cost]))
  const taxOf = new Map<string, number>()
  for (const { line_item_id: id, rate } of taxLines) {
    taxOf.set(id, (taxOf.get(id) ?? 0) + Math.round(Number(rate) * 100))
  }

  return products.flatMap((product) =>
    product.variants.map((variant): MenuVariant => {
      const taxRateBps = taxOf.get(product.id) ?? null
      const commissionRateBps = commissionOf.get(product.id) ?? null
      const cost = costOf.get(variant.id) ?? null

      // Computed on request, so the generated types don't list it.
      const calculated = (
        variant as { calculated_price?: CalculatedPriceSet | null }
      ).calculated_price
      const amount = calculated?.calculated_amount
      let price: number | null = null
      if (amount !== null && amount !== undefined) {
        const withTax = calculated?.is_calculated_price_tax_inclusive
          ? Number(amount)
          : Number(amount) * (1 + (taxRateBps ?? 0) / 10_000)
        price = toMinorUnits(withTax, shop.currency)
      }

      const isPublished =
        product.status === "published" &&
        !!product.sales_channels?.some(
          (channel) => channel?.id === shop.salesChannelId
        )
      // Every variant is tracked: see `workflows/track-stock.ts`.
      const stock = Math.max(0, availability[variant.id]?.availability ?? 0)

      let notOnMenu: NotOnMenu = null
      if (price === null) notOnMenu = "price"
      else if (taxRateBps === null) notOnMenu = "tax"
      else if (cost === null) notOnMenu = "cost"
      else if (commissionRateBps === null) notOnMenu = "commission"
      else if (!isPublished) notOnMenu = "unpublished"
      else if (stock === 0) notOnMenu = "sold-out"

      return {
        id: variant.id,
        productId: product.id,
        title: variant.title,
        name:
          product.variants.length > 1
            ? `${product.title}（${variant.title}）`
            : product.title,
        description: product.description ?? "",
        category: product.categories?.[0]?.name ?? "メニュー",
        price,
        cost,
        taxRateBps,
        commissionRateBps,
        stock,
        notOnMenu,
      }
    })
  )
}
