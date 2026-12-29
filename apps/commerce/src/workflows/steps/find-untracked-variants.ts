import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/** What is missing before Medusa counts these variants' stock. All variants without `variant_ids`. */
export const findUntrackedVariantsStep = createStep(
  "find-untracked-variants",
  async (input: { variant_ids?: string[] }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const [
      { data: variants },
      {
        data: [location],
      },
    ] = await Promise.all([
      query.graph({
        entity: "product_variant",
        fields: [
          "id",
          "title",
          "manage_inventory",
          "allow_backorder",
          "product.title",
          "inventory_items.inventory_item_id",
          "inventory_items.inventory.location_levels.location_id",
        ],
        filters: input.variant_ids ? { id: input.variant_ids } : {},
      }),
      // A shop has one, from `setup-pickup-shop`.
      query.graph({
        entity: "stock_location",
        fields: ["id"],
        pagination: { take: 1, order: { created_at: "ASC" } },
      }),
    ])
    if (!location) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "The shop has no stock location"
      )
    }

    const links = variants.flatMap(({ inventory_items }) => inventory_items ?? [])
    return new StepResponse({
      location_id: location.id,
      /** Without a count. */
      uncounted: variants
        .filter(({ inventory_items }) => !inventory_items?.length)
        .map(({ id, title, product }) => ({
          variant_id: id,
          title: [product?.title, title].filter(Boolean).join(" "),
        })),
      /** Counted, but not at the shop. */
      item_ids_elsewhere: [
        ...new Set(
          links
            .filter(
              (link) =>
                !link?.inventory?.location_levels?.some(
                  (level) => level?.location_id === location.id
                )
            )
            .flatMap((link) => (link ? [link.inventory_item_id] : []))
        ),
      ],
      /** Sold without looking at the count. */
      ignored_ids: variants
        .filter((variant) => !variant.manage_inventory || variant.allow_backorder)
        .map(({ id }) => id),
    })
  }
)
