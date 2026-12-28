import { model } from "@medusajs/framework/utils"

/** What the platform knows about an order and Medusa has no place for. */
const PickupOrder = model
  .define("pickup_order", {
    /** The platform's id, the one buyers see. */
    id: model.id().primaryKey(),
    /** Medusa's order. */
    order_id: model.text().unique(),
    buyer_id: model.text(),
    buyer_name: model.text(),
    request_id: model.text(),
    /** The payment, on the shop's own merchant account. */
    payment_id: model.text().nullable(),
    placed_at: model.dateTime(),
    pickup_at: model.dateTime(),
    /** Prices, costs and rates as they were when the order was placed. */
    lines: model.json(),
  })
  .indexes([{ on: ["buyer_id", "request_id"], unique: true }])

export default PickupOrder
