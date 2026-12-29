import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MESSAGES } from "../../lib/messages"

export type SetStockInput = {
  variant_id: string
  /** How many are left to sell. */
  available?: number
  /** Or how many more, or fewer. It never goes below zero. */
  change?: number
}

/**
 * Counts what is left to sell, not what is on the shelf: orders that still have
 * to be prepared keep what they reserved.
 */
export const setStockStep = createStep(
  "set-stock",
  async ({ variant_id, available, change = 0 }: SetStockInput, { container }) => {
    const {
      data: [variant],
    } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "product_variant",
      fields: [
        "inventory_items.inventory_item_id",
        "inventory_items.required_quantity",
        "inventory_items.inventory.location_levels.location_id",
      ],
      filters: { id: variant_id },
    })
    const links = (variant?.inventory_items ?? []).flatMap((link) => {
      const locationId = link?.inventory?.location_levels?.[0]?.location_id
      return link && locationId
        ? [
            {
              inventoryItemId: link.inventory_item_id,
              locationId,
              required: Number(link.required_quantity ?? 1),
            },
          ]
        : []
    })
    if (!links.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, MESSAGES.productNotFound.ja)
    }

    const inventory = container.resolve(Modules.INVENTORY)
    // The same lock as when an order reserves stock.
    const result = await container.resolve(Modules.LOCKING).execute(
      links.map(({ inventoryItemId }) => inventoryItemId),
      async () => {
        const counts = await Promise.all(
          links.map(async (link) => {
            const level = await inventory.retrieveInventoryLevelByItemAndLocation(
              link.inventoryItemId,
              link.locationId
            )
            return {
              ...link,
              free: Number(level.stocked_quantity) - Number(level.reserved_quantity),
            }
          })
        )
        const current = Math.min(
          ...counts.map(({ free, required }) => Math.floor(free / required))
        )
        const target = Math.max(0, available ?? current + change)
        const adjustments = counts
          .map(({ inventoryItemId, locationId, free, required }) => ({
            inventoryItemId,
            locationId,
            adjustment: target * required - free,
          }))
          .filter(({ adjustment }) => adjustment !== 0)
        if (adjustments.length) {
          await inventory.adjustInventory(adjustments)
        }
        return { target, adjustments }
      }
    )
    return new StepResponse(result.target, result.adjustments)
  },
  async (adjustments, { container }) => {
    if (adjustments?.length) {
      await container.resolve(Modules.INVENTORY).adjustInventory(
        adjustments.map((row) => ({ ...row, adjustment: -row.adjustment }))
      )
    }
  }
)
