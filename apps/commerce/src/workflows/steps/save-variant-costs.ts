import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PLATFORM_MODULE } from "../../modules/platform"
import type PlatformModuleService from "../../modules/platform/service"

type Input = { variant_id: string; cost: number }[]

export const saveVariantCostsStep = createStep(
  "save-variant-costs",
  async (costs: Input, { container }) => {
    const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
    const existing = await platform.listVariantCosts({
      variant_id: costs.map(({ variant_id }) => variant_id),
    })
    const idOf = new Map(existing.map((row) => [row.variant_id, row.id]))

    const created = await platform.createVariantCosts(
      costs.filter(({ variant_id }) => !idOf.has(variant_id))
    )
    await platform.updateVariantCosts(
      costs.flatMap(({ variant_id, cost }) => {
        const id = idOf.get(variant_id)
        return id ? [{ id, cost }] : []
      })
    )
    return new StepResponse(undefined, {
      created: created.map(({ id }) => id),
      previous: existing.map(({ id, cost }) => ({ id, cost })),
    })
  },
  async (saved, { container }) => {
    if (!saved) {
      return
    }
    const platform = container.resolve<PlatformModuleService>(PLATFORM_MODULE)
    await platform.deleteVariantCosts(saved.created)
    await platform.updateVariantCosts(saved.previous)
  }
)
