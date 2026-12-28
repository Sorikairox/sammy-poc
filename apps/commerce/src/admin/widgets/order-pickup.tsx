import type { Earnings } from "@sammy/commission"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../lib/client"
import { EarningsBreakdown } from "../lib/earnings"

type PickupResponse = {
  buyer_name: string
  pickup_at: string
  currency: string
  earnings: Earnings
}

const OrderPickupWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const { data, isPending } = useQuery({
    queryKey: ["order-pickup", order.id],
    queryFn: () => sdk.client.fetch<PickupResponse>(`/admin/orders/${order.id}/pickup`),
    retry: false,
  })

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Pickup</Heading>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        {data ? (
          <>
            <Text size="small" leading="compact" weight="plus">
              {new Intl.DateTimeFormat(undefined, {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
                timeZoneName: "short",
              }).format(new Date(data.pickup_at))}
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              For {data.buyer_name}
            </Text>
          </>
        ) : (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {isPending ? "Loading" : "This order wasn't placed for pickup."}
          </Text>
        )}
      </div>
      {data && (
        <div className="px-6 py-4">
          <EarningsBreakdown currency={data.currency} earnings={data.earnings} />
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details" })

export default OrderPickupWidget
