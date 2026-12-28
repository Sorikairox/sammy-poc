import { fromMinorUnits } from "@sammy/commission"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  acquireLockStep,
  createOrderWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import { type PickupOrderLine, pickupOrderLock } from "../lib/pickup-orders"
import type { Shop } from "../lib/shop"
import { createPickupOrderStep } from "./steps/create-pickup-order"
import { findPickupOrderStep } from "./steps/find-pickup-order"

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
        })),
        metadata: { pickup_at: order.pickupAt },
      }))
      const created = createOrderWorkflow.runAsStep({ input: orderInput })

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
