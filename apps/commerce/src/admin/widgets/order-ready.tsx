import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../lib/client"
import { formatPickupTime, usePickup } from "../lib/pickup"
import { useText } from "../lib/text"

/** Only there while something is left to prepare. */
const OrderReadyWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const { t, locale } = useText()
  const queryClient = useQueryClient()
  const { data: pickup } = usePickup(order)
  const markReady = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/orders/${order.id}/ready`, { method: "POST" }),
    onSuccess: async () => {
      toast.success(t("order.markedReady"))
      // The dashboard's own key for orders. Awaited, so that the button can't be pressed again.
      await queryClient.invalidateQueries({ queryKey: ["orders"] })
    },
    onError: (error) => toast.error(error.message),
  })

  const isLeft = order.items?.some(
    (item) => item.detail.fulfilled_quantity < item.quantity
  )
  if (
    !pickup ||
    !isLeft ||
    order.status === "canceled" ||
    order.payment_status === "refunded"
  ) {
    return null
  }
  const isPaid = order.payment_status === "captured"

  return (
    <Container className="flex items-center justify-between gap-x-4 px-6 py-4">
      <div className="flex flex-col gap-y-1">
        <Text size="small" leading="compact" weight="plus">
          {`${formatPickupTime(pickup.pickup_at, locale)}　${t("common.buyer", { name: pickup.buyer_name })}`}
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {isPaid
            ? t("order.readyHint")
            : t("order.unpaidHint")}
        </Text>
      </div>
      <Button
        size="large"
        className="shrink-0 whitespace-nowrap"
        disabled={!isPaid}
        isLoading={markReady.isPending}
        onClick={() => markReady.mutate()}
      >
        {t("order.ready")}
      </Button>
    </Container>
  )
}

// `migration-scripts/show-ready-button-first.ts` places it by this id.
export const config = defineWidgetConfig({ id: "order-ready", zone: "order.details" })

export default OrderReadyWidget
