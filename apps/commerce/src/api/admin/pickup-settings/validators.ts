import { z } from "@medusajs/framework/zod"

export const PickupSettingsSchema = z.object({ next_day_pickup: z.boolean() })
export type PickupSettingsSchema = z.infer<typeof PickupSettingsSchema>
