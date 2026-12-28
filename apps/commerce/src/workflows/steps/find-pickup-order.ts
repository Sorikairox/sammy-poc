import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PLATFORM_MODULE } from "../../modules/platform"
import type PlatformModuleService from "../../modules/platform/service"

type Input = { buyer_id: string; request_id: string }

export const findPickupOrderStep = createStep(
  "find-pickup-order",
  async (input: Input, { container }) => {
    const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
    const [existing] = await platform.listPickupOrders(input)
    return new StepResponse(existing?.id ?? null)
  }
)
