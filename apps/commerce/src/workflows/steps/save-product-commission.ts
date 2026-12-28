import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PLATFORM_MODULE } from "../../modules/platform"
import type PlatformModuleService from "../../modules/platform/service"

type Saved = { id: string; previous_rate_bps: number | null }

type Input = { product_id: string; rate_bps: number }

export const saveProductCommissionStep = createStep(
  "save-product-commission",
  async (input: Input, { container }) => {
    const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
    const [previous] = await platform.listProductCommissions({
      product_id: input.product_id,
    })
    if (previous) {
      await platform.updateProductCommissions({
        id: previous.id,
        rate_bps: input.rate_bps,
      })
      return new StepResponse<string, Saved>(previous.id, {
        id: previous.id,
        previous_rate_bps: previous.rate_bps,
      })
    }
    const created = await platform.createProductCommissions(input)
    return new StepResponse<string, Saved>(created.id, {
      id: created.id,
      previous_rate_bps: null,
    })
  },
  async (saved, { container }) => {
    if (!saved) {
      return
    }
    const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
    if (saved.previous_rate_bps !== null) {
      await platform.updateProductCommissions({
        id: saved.id,
        rate_bps: saved.previous_rate_bps,
      })
    } else {
      await platform.deleteProductCommissions(saved.id)
    }
  }
)
