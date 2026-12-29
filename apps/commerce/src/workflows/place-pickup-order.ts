import { fromMinorUnits } from "@sammy/commission"
import type { ConfirmVariantInventoryWorkflowInputDTO } from "@medusajs/framework/types"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  acquireLockStep,
  confirmVariantInventoryWorkflow,
  createOrderWorkflow,
  releaseLockStep,
  reserveInventoryStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows"
import { type PickupOrderLine, pickupOrderLock } from "../lib/pickup-orders"
import type { Shop } from "../lib/shop"
import { createPickupOrderStep } from "./steps/create-pickup-order"
import { findPickupOrderStep } from "./steps/find-pickup-order"

/** What Medusa needs to know where a variant is in stock. */
const STOCK_FIELDS = [
  "id",
  "manage_inventory",
  "allow_backorder",
  "inventory_items.variant_id",
  "inventory_items.inventory_item_id",
  "inventory_items.required_quantity",
  "inventory_items.inventory.location_levels.raw_stocked_quantity",
  "inventory_items.inventory.location_levels.raw_reserved_quantity",
  "inventory_items.inventory.location_levels.location_id",
  "inventory_items.inventory.location_levels.stock_locations.id",
  "inventory_items.inventory.location_levels.stock_locations.sales_channels.id",
]

export type PlacePickupOrderInput = {
  shop: Shop
  order: {
    id: string
    buyerId: string
    buyerName: string
    requestId: string
    paymentId: string
    placedAt: string
    pickupAt: string
    lines: PickupOrderLine[]
  }
}

/** Creates the order once per buyer and request, however often it is asked. */
export const placePickupOrderWorkflow = createWorkflow(
  "place-pickup-order",
  function (input: PlacePickupOrderInput) {
    const lock = transform({ input }, ({ input: { order } }) => ({
      key: pickupOrderLock(order.buyerId, order.requestId),
      timeout: 10,
      ttl: 30,
    }))
    acquireLockStep(lock)

    const existing = findPickupOrderStep({
      buyer_id: input.order.buyerId,
      request_id: input.order.requestId,
    })

    when({ existing }, ({ existing }) => !existing).then(() => {
      const orderInput = transform({ input }, ({ input: { shop, order } }) => ({
        region_id: shop.regionId,
        currency_code: shop.currency,
        sales_channel_id: shop.salesChannelId,
        // The name for the counter, and the country for the tax. Nobody delivers.
        shipping_address: {
          first_name: order.buyerName,
          country_code: shop.country,
        },
        items: order.lines.map((line) => ({
          variant_id: line.itemId,
          title: line.name,
          quantity: line.quantity,
          unit_price: fromMinorUnits(line.unitPrice, shop.currency),
          is_tax_inclusive: true,
          // Otherwise it depends on each product's settings, and Medusa can't
          // prepare an order that mixes both.
          requires_shipping: false,
        })),
        metadata: { pickup_at: order.pickupAt },
      }))
      const created = createOrderWorkflow.runAsStep({ input: orderInput })

      // Medusa's checkout does this, but not `createOrderWorkflow`. Without it,
      // stock never goes down, and tracked items can't be marked as ready.
      const variantIds = transform({ input }, ({ input }) =>
        input.order.lines.map(({ itemId }) => itemId)
      )
      const { data: variants } = useQueryGraphStep({
        entity: "variant",
        fields: STOCK_FIELDS,
        filters: { id: variantIds },
      })
      const toReserve = confirmVariantInventoryWorkflow.runAsStep({
        input: transform({ input, created, variants }, (data) => ({
          sales_channel_id: data.input.shop.salesChannelId,
          variants: data.variants as unknown as ConfirmVariantInventoryWorkflowInputDTO["variants"],
          items: (data.created.items ?? []).map((item) => ({
            id: item.id,
            variant_id: item.variant_id,
            quantity: item.quantity,
          })),
        })),
      })
      reserveInventoryStep({ items: toReserve.items })

      const row = transform({ input, created }, ({ input, created }) => ({
        id: input.order.id,
        order_id: created.id,
        buyer_id: input.order.buyerId,
        buyer_name: input.order.buyerName,
        request_id: input.order.requestId,
        payment_id: input.order.paymentId,
        placed_at: input.order.placedAt,
        pickup_at: input.order.pickupAt,
        lines: input.order.lines,
      }))
      createPickupOrderStep(row)
    })

    releaseLockStep({ key: lock.key })
    return new WorkflowResponse(input.order.id)
  }
)
