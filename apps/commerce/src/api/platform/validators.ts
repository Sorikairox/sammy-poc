import { z } from "@medusajs/framework/zod"

const amount = z.number().int().min(0)
const rate = z.number().int().min(0).max(10_000)

export const PlaceOrderSchema = z.object({
  id: z.uuid(),
  buyerId: z.string().min(1),
  buyerName: z.string().min(1),
  requestId: z.string().min(1),
  paymentId: z.string().min(1),
  placedAt: z.iso.datetime(),
  pickupAt: z.iso.datetime(),
  lines: z
    .array(
      z.object({
        itemId: z.string().min(1),
        name: z.string(),
        quantity: z.number().int().min(1),
        unitPrice: amount,
        unitCost: amount,
        taxRateBps: rate,
        cardFeeRateBps: rate,
        commissionRateBps: rate,
      })
    )
    .min(1),
})
export type PlaceOrderSchema = z.infer<typeof PlaceOrderSchema>

/** The buyer is required: orders are only ever asked for on behalf of one. */
export const FindOrdersSchema = z.object({
  buyer_id: z.string().min(1),
  request_id: z.string().min(1).optional(),
})
export type FindOrdersSchema = z.infer<typeof FindOrdersSchema>
