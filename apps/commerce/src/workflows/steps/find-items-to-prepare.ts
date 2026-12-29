import {
  ContainerRegistrationKeys,
  MathBN,
  MedusaError,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { assertCanHandOver, listPickupOrders } from "../../lib/pickup-orders"
import { MESSAGES } from "../../lib/messages"

type ItemsToPrepare = {
  shipping_option_id: string
  items: { id: string; quantity: number }[]
}

/** Nothing when the whole order is ready already. */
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
    assertCanHandOver(pickup)
    const items = (order?.items ?? []).flatMap((item) => {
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
        MESSAGES.noPickupOption.ja
      )
    }
    return new StepResponse(
      (items.length
        ? { shipping_option_id: option.id, items }
        : null) as ItemsToPrepare
    )
  }
)
