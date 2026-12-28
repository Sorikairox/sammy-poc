import { z } from "@medusajs/framework/zod"

export const SetCommissionSchema = z.object({
  /** The workflow checks the minimum. */
  rate_bps: z.number().int(),
  costs: z
    .array(
      z.object({
        variant_id: z.string().min(1),
        /** Minor units. */
        cost: z.number().int().min(0),
      })
    )
    .min(1),
})
export type SetCommissionSchema = z.infer<typeof SetCommissionSchema>
