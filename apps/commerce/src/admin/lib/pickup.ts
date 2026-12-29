import type { Commission } from "@sammy/commission"
import type { AdminOrder } from "@medusajs/framework/types"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "./client"

export type PickupResponse = {
  buyer_name: string
  pickup_at: string
  currency: string
  commission: Commission
  /** `null` unless the order is cancelled or refunded. */
  refund: "none" | "pending" | "done" | "unknown" | null
}

export const usePickup = (order: AdminOrder) =>
  useQuery({
    queryKey: ["order-pickup", order.id, order.status, order.payment_status],
    queryFn: () => sdk.client.fetch<PickupResponse>(`/admin/orders/${order.id}/pickup`),
    retry: false,
  })

export const formatPickupTime = (pickupAt: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(pickupAt))
