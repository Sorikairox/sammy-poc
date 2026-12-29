import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Text } from "@medusajs/ui"
import { EarningsBreakdown, RefundBreakdown } from "../lib/earnings"
import { formatPickupTime, usePickup } from "../lib/pickup"
import { useText } from "../lib/text"

const OrderPickupWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const { t, locale } = useText()
  const { data, isPending } = usePickup(order)

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">{t("order.title")}</Heading>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        {data ? (
          <>
            <Text size="small" leading="compact" weight="plus">
              {formatPickupTime(data.pickup_at, locale)}
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {t("common.buyer", { name: data.buyer_name })}
            </Text>
          </>
        ) : (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {isPending ? t("common.loading") : t("order.notPickup")}
          </Text>
        )}
      </div>
      {data && (
        <div className="flex flex-col gap-y-4 px-6 py-4">
          {data.refund ? (
            <>
              <Text
                size="small"
                className={data.refund === "done" ? undefined : "text-ui-fg-error"}
              >
                {t(`order.refund.${data.refund}`)}
              </Text>
              <RefundBreakdown currency={data.currency} commission={data.commission} />
            </>
          ) : (
            <>
              <EarningsBreakdown currency={data.currency} commission={data.commission} />
              <Text size="small" className="text-ui-fg-subtle">
                {t("order.cancelHint")}
              </Text>
            </>
          )}
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details" })

export default OrderPickupWidget
