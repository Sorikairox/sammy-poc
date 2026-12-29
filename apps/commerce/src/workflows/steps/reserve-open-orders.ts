import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

type Input = { variant_ids?: string[]; location_id: string }

/**
 * Medusa refuses to mark a tracked item as ready unless it was reserved when it
 * was ordered. Orders from before their items were tracked lack that. What they
 * need is added on top, so that as much is left to sell as before.
 */
export const reserveOpenOrdersStep = createStep(
  "reserve-open-orders",
  async ({ variant_ids, location_id }: Input, { container }) => {
    if (variant_ids && !variant_ids.length) {
      return new StepResponse([] as string[], [] as string[])
    }
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const inventory = container.resolve(Modules.INVENTORY)

    const [{ data: variants }, { data: orders }] = await Promise.all([
      query.graph({
        entity: "product_variant",
        fields: [
          "id",
          "inventory_items.inventory_item_id",
          "inventory_items.required_quantity",
        ],
        filters: variant_ids ? { id: variant_ids } : {},
      }),
      query.graph({
        entity: "order",
        fields: [
          "status",
          "items.id",
          "items.variant_id",
          "items.quantity",
          "items.detail.fulfilled_quantity",
        ],
      }),
    ])
    const itemsOf = new Map(variants.map((v) => [v.id, v.inventory_items ?? []]))
    const open = orders
      .filter(({ status }) => status !== "canceled")
      .flatMap(({ items }) => items ?? [])
      .flatMap((line) => {
        const left =
          Number(line?.quantity ?? 0) - Number(line?.detail?.fulfilled_quantity ?? 0)
        return line?.variant_id && left > 0
          ? [{ id: line.id, variantId: line.variant_id, left }]
          : []
      })
    if (!open.length) {
      return new StepResponse([] as string[], [] as string[])
    }

    const reserved = new Set(
      (
        await inventory.listReservationItems(
          { line_item_id: open.map(({ id }) => id) },
          { take: null as unknown as number }
        )
      ).map(({ line_item_id }) => line_item_id)
    )
    const missing = open
      .filter(({ id }) => !reserved.has(id))
      .flatMap(({ id, variantId, left }) =>
        (itemsOf.get(variantId) ?? []).flatMap((link) =>
          link
            ? [
                {
                  line_item_id: id,
                  inventory_item_id: link.inventory_item_id,
                  location_id,
                  quantity: left * Number(link.required_quantity ?? 1),
                },
              ]
            : []
        )
      )
    if (!missing.length) {
      return new StepResponse([] as string[], [] as string[])
    }

    const keys = [...new Set(missing.map((row) => row.inventory_item_id))]
    const created = await container
      .resolve(Modules.LOCKING)
      .execute(keys, async () => {
        await inventory.adjustInventory(
          missing.map((row) => ({
            inventoryItemId: row.inventory_item_id,
            locationId: row.location_id,
            adjustment: row.quantity,
          }))
        )
        return inventory.createReservationItems(missing)
      })
    const ids = created.map(({ id }) => id)
    return new StepResponse(ids, ids)
  },
  async (ids, { container }) => {
    if (!ids?.length) {
      return
    }
    const inventory = container.resolve(Modules.INVENTORY)
    const rows = await inventory.listReservationItems({ id: ids })
    await inventory.deleteReservationItems(ids)
    await inventory.adjustInventory(
      rows.map((row) => ({
        inventoryItemId: row.inventory_item_id,
        locationId: row.location_id,
        adjustment: -Number(row.quantity),
      }))
    )
  }
)
