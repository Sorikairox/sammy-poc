import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

/**
 * Every product has a stock. Medusa's forms can turn that off, and it then
 * deletes the count, which `workflows/hooks/track-stock.ts` can't bring back.
 */
export function keepStockTracked(
  req: MedusaRequest,
  _: MedusaResponse,
  next: MedusaNextFunction
) {
  // Whether Medusa has validated the body by now depends on the route.
  turnOn(req.body)
  turnOn(req.validatedBody)
  next()
}

/** Variants come alone, inside their product, or in batches of either. */
function turnOn(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(turnOn)
  } else if (value && typeof value === "object") {
    const fields = value as Record<string, unknown>
    if ("manage_inventory" in fields) fields.manage_inventory = true
    if ("allow_backorder" in fields) fields.allow_backorder = false
    Object.values(fields).forEach(turnOn)
  }
}
