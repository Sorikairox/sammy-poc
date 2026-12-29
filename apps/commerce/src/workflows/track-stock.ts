import { Modules } from "@medusajs/framework/utils"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createInventoryItemsWorkflow,
  createInventoryLevelsStep,
  createLinksWorkflow,
  updateProductVariantsStep,
} from "@medusajs/medusa/core-flows"
import { findUntrackedVariantsStep } from "./steps/find-untracked-variants"
import { reserveOpenOrdersStep } from "./steps/reserve-open-orders"

export type TrackStockInput = {
  /** All of the shop's without it. */
  variant_ids?: string[]
  /** For variants that had no count yet. */
  starting_stock: number
}

/** Every product has a stock. Doing it again changes nothing. */
export const trackStockWorkflow = createWorkflow(
  "track-stock",
  function (input: TrackStockInput) {
    const found = findUntrackedVariantsStep({ variant_ids: input.variant_ids })

    when({ found }, ({ found }) => !!found.uncounted.length).then(() => {
      const items = createInventoryItemsWorkflow.runAsStep({
        input: transform({ input, found }, ({ input, found }) => ({
          items: found.uncounted.map(({ title }) => ({
            title,
            location_levels: [
              {
                location_id: found.location_id,
                stocked_quantity: input.starting_stock,
              },
            ],
          })),
        })),
      })
      createLinksWorkflow.runAsStep({
        input: transform({ found, items }, ({ found, items }) =>
          found.uncounted.map(({ variant_id }, index) => ({
            [Modules.PRODUCT]: { variant_id },
            [Modules.INVENTORY]: { inventory_item_id: items[index].id },
            data: { required_quantity: 1 },
          }))
        ),
      })
    })

    when({ found }, ({ found }) => !!found.item_ids_elsewhere.length).then(() => {
      createInventoryLevelsStep(
        transform({ input, found }, ({ input, found }) =>
          found.item_ids_elsewhere.map((inventory_item_id) => ({
            inventory_item_id,
            location_id: found.location_id,
            stocked_quantity: input.starting_stock,
          }))
        )
      )
    })

    when({ found }, ({ found }) => !!found.ignored_ids.length).then(() => {
      // The step, not the workflow: that one's hook brings us here.
      updateProductVariantsStep(
        transform({ found }, ({ found }) => ({
          selector: { id: found.ignored_ids },
          update: { manage_inventory: true, allow_backorder: false },
        }))
      )
    })

    reserveOpenOrdersStep(
      transform({ input, found }, ({ input, found }) => ({
        // Only those that just became tracked can lack reservations.
        variant_ids: input.variant_ids && found.ignored_ids,
        location_id: found.location_id,
      }))
    )
    return new WorkflowResponse(found.ignored_ids)
  }
)
