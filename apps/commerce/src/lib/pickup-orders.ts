import type { Sale } from "@sammy/commission"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { PLATFORM_MODULE } from "../modules/platform"
import type PlatformModuleService from "../modules/platform/service"
import { MESSAGES } from "./messages"

export type PickupOrderLine = Sale & { itemId: string; name: string }

type Filters = {
  id?: string
  order_id?: string
  buyer_id?: string
  request_id?: string
  pickup_at?: { $gte: Date }
}

type Options = { take: number | null; order: Record<string, "ASC" | "DESC"> }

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

/** The newest hundred first, unless asked otherwise. */
export async function listPickupOrders(
  container: MedusaContainer,
  filters: Filters,
  options: Options = { take: 100, order: { placed_at: "DESC" } }
) {
  const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const rows = await platform.listPickupOrders(filters, options)
  if (!rows.length) {
    return []
  }
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "status",
      "items.quantity",
      "items.detail.fulfilled_quantity",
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
      orderId: row.order_id,
      displayId: order.display_id,
      buyerId: row.buyer_id,
      buyerName: row.buyer_name,
      requestId: row.request_id,
      paymentId: row.payment_id,
      status: statusOf(order),
      /** Shops can also prepare a part of an order, with Medusa's own form. */
      isAllPrepared: (order.items ?? []).every(
        (item) =>
          Number(item?.detail?.fulfilled_quantity ?? 0) >= Number(item?.quantity ?? 0)
      ),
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

type PickupOrder = Awaited<ReturnType<typeof listPickupOrders>>[number]

/** Shop owners read these errors. */
export function assertCanHandOver(
  order: PickupOrder | undefined
): asserts order is PickupOrder {
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, MESSAGES.orderNotFound.ja)
  }
  if (order.status === "cancelled" || order.isRefunded) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      MESSAGES.orderCancelled.ja
    )
  }
  if (!order.isPaid) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      MESSAGES.orderUnpaid.ja
    )
  }
}

export const pickupOrderLock = (buyerId: string, requestId: string) =>
  `pickup-order:${buyerId}:${requestId}`
