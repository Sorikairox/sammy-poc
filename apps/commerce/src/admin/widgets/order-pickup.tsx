import type { Commission } from "@sammy/commission"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../lib/client"
import { EarningsBreakdown, RefundBreakdown } from "../lib/earnings"

type PickupResponse = {
  buyer_name: string
  pickup_at: string
  currency: string
  commission: Commission
  /** `null` unless the order is cancelled or refunded. */
  refund: "none" | "pending" | "done" | "unknown" | null
}

const REFUND: Record<NonNullable<PickupResponse["refund"]>, string> = {
  done: "お客様に全額を返金しました。",
  pending:
    "Stripeの残高が足りないため、返金を保留しています。残高が補充されると自動で返金されます。45日以内に補充してください。",
  none: "返金が完了していません。Stripeの管理画面からお客様に返金してください。",
  unknown: "返金の状況を確認できませんでした。ページを再読み込みしてください。",
}

const OrderPickupWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const { data, isPending } = useQuery({
    queryKey: ["order-pickup", order.id, order.status, order.payment_status],
    queryFn: () => sdk.client.fetch<PickupResponse>(`/admin/orders/${order.id}/pickup`),
    retry: false,
  })

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">店頭受け取り</Heading>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        {data ? (
          <>
            <Text size="small" leading="compact" weight="plus">
              {new Intl.DateTimeFormat("ja-JP", {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
                timeZoneName: "short",
              }).format(new Date(data.pickup_at))}
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {data.buyer_name} 様
            </Text>
          </>
        ) : (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {isPending ? "読み込み中" : "店頭受け取りの注文ではありません。"}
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
                {REFUND[data.refund]}
              </Text>
              <RefundBreakdown currency={data.currency} commission={data.commission} />
            </>
          ) : (
            <>
              <EarningsBreakdown currency={data.currency} commission={data.commission} />
              <Text size="small" className="text-ui-fg-subtle">
                注文をキャンセルすると、お客様に全額が自動で返金されます。カード決済手数料とプラットフォーム手数料はお店に戻りません。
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
