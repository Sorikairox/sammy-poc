import { z } from "@medusajs/framework/zod"

const MOST = 99_999

/** One or the other. A change, for the buttons: two people may press them at once. */
export const SetStockSchema = z
  .object({
    available: z.number().int().min(0).max(MOST).optional(),
    change: z.number().int().min(-MOST).max(MOST).optional(),
  })
  .refine(({ available, change }) => (available === undefined) !== (change === undefined), {
    message: "Send either available or change",
  })
export type SetStockSchema = z.infer<typeof SetStockSchema>
