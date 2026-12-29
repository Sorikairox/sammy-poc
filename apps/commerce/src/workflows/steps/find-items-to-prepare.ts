import {
  ContainerRegistrationKeys,
  MathBN,
  MedusaError,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { listPickupOrders } from "../../lib/pickup-orders"

type ItemsToPrepare = {
  shipping_option_id: string
  items: { id: string; quantity: number }[]
}

/** Nothing when the whole order is ready already. Shop owners read these errors. */
export const findItemsToPrepareStep = createStep(
  "find-items-to-prepare",
  async ({ order_id }: { order_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const [
      [pickup],
      {
        data: [order],
      },
      {
        data: [option],
      },
    ] = await Promise.all([
      listPickupOrders(container, { order_id }),
      query.graph({
        entity: "order",
        fields: ["id", "items.id", "items.quantity", "items.detail.fulfilled_quantity"],
        filters: { id: order_id },
      }),
      query.graph({
        entity: "shipping_option",
        fields: ["id"],
        filters: { service_zone: { fulfillment_set: { type: "pickup" } } },
        pagination: { take: 1, order: { created_at: "ASC" } },
      }),
    ])
    if (!pickup || !order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "注文が見つかりません。")
    }
    if (pickup.status === "cancelled" || pickup.isRefunded) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "キャンセルまたは返金済みの注文は、準備完了にできません。"
      )
    }
    if (!pickup.isPaid) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "お支払いがまだ完了していないため、準備完了にできません。"
      )
    }
    const items = (order.items ?? []).flatMap((item) => {
      if (!item) {
        return []
      }
      const quantity = MathBN.sub(
        item.quantity,
        item.detail?.fulfilled_quantity ?? 0
      ).toNumber()
      return quantity > 0 ? [{ id: item.id, quantity }] : []
    })
    if (items.length && !option) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "店頭受け取りの設定が見つかりません。"
      )
    }
    return new StepResponse(
      (items.length
        ? { shipping_option_id: option.id, items }
        : null) as ItemsToPrepare
    )
  }
)
