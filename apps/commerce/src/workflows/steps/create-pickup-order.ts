import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import type { PickupOrderLine } from "../../lib/pickup-orders"
import { PLATFORM_MODULE } from "../../modules/platform"
import type PlatformModuleService from "../../modules/platform/service"

type Input = {
  id: string
  order_id: string
  buyer_id: string
  buyer_name: string
  request_id: string
  payment_id: string
  placed_at: string
  pickup_at: string
  lines: PickupOrderLine[]
}

export const createPickupOrderStep = createStep(
  "create-pickup-order",
  async (input: Input, { container }) => {
    const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
    const { id } = await platform.createPickupOrders({
      ...input,
      placed_at: new Date(input.placed_at),
      pickup_at: new Date(input.pickup_at),
      lines: input.lines as unknown as Record<string, unknown>,
    })
    return new StepResponse(id, id)
  },
  async (id, { container }) => {
    if (id) {
      await container
        .resolve<PlatformModuleService>(PLATFORM_MODULE)
        .deletePickupOrders(id)
    }
  }
)
