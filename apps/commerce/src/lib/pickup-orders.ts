import type { Sale } from "@sammy/commission"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PLATFORM_MODULE } from "../modules/platform"
import type PlatformModuleService from "../modules/platform/service"

export type PickupOrderLine = Sale & { itemId: string; name: string }

type Filters = {
  id?: string
  order_id?: string
  buyer_id?: string
  request_id?: string
}

type Fulfillment = {
  canceled_at?: Date | string | null
  delivered_at?: Date | string | null
} | null

/** Medusa's own actions drive this: fulfilling an order means it is ready at the counter. */
function statusOf(order: { status: string; fulfillments?: Fulfillment[] | null }) {
  if (order.status === "canceled") {
    return "cancelled"
  }
  const active = (order.fulfillments ?? []).filter(
    (fulfillment) => fulfillment && !fulfillment.canceled_at
  )
  if (!active.length) {
    return "placed"
  }
  return active.every((fulfillment) => fulfillment?.delivered_at)
    ? "collected"
    : "ready"
}

/** Newest first. */
export async function listPickupOrders(
  container: MedusaContainer,
  filters: Filters
) {
  const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const rows = await platform.listPickupOrders(filters, {
    take: 100,
    order: { placed_at: "DESC" },
  })
  if (!rows.length) {
    return []
  }
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "status",
      "currency_code",
      "fulfillments.canceled_at",
      "fulfillments.delivered_at",
      "payment_collections.captured_amount",
      "payment_collections.refunded_amount",
    ],
    filters: { id: rows.map((row) => row.order_id) },
  })
  const orderOf = new Map(orders.map((order) => [order.id, order]))

  return rows.flatMap((row) => {
    const order = orderOf.get(row.order_id)
    if (!order) {
      return []
    }
    const sumOf = (field: "captured_amount" | "refunded_amount") =>
      (order.payment_collections ?? []).reduce(
        (sum, collection) => sum + Number(collection?.[field] ?? 0),
        0
      )
    const lines = row.lines as unknown as PickupOrderLine[]
    return {
      id: row.id,
      buyerId: row.buyer_id,
      buyerName: row.buyer_name,
      requestId: row.request_id,
      paymentId: row.payment_id,
      status: statusOf(order),
      isPaid: sumOf("captured_amount") > 0,
      isRefunded: sumOf("refunded_amount") > 0,
      currency: order.currency_code.toUpperCase(),
      placedAt: row.placed_at,
      pickupAt: row.pickup_at,
      total: lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
      lines,
    }
  })
}

export const pickupOrderLock = (buyerId: string, requestId: string) =>
  `pickup-order:${buyerId}:${requestId}`
