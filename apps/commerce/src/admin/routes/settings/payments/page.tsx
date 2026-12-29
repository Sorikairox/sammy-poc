import { CARD_FEE_RATE_BPS } from "@sammy/commission"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { sdk } from "../../../lib/client"
import { formatRate } from "../../../lib/earnings"

type Status = "none" | "incomplete" | "ready"

const STATUS: Record<
  Status,
  { label: string; color: "grey" | "orange" | "green"; text: string; action: string }
> = {
  none: {
    label: "未登録",
    color: "grey",
    text: "オンラインで注文を受け付けるには、お店のStripeアカウントが必要です。登録が完了するまで、お客様は注文できません。",
    action: "Stripeに登録する",
  },
  incomplete: {
    label: "手続き中",
    color: "orange",
    text: "Stripeでの入力が残っているか、審査中です。完了するまで、お客様は注文できません。",
    action: "Stripeで手続きを続ける",
  },
  ready: {
    label: "利用できます",
    color: "green",
    text: "カードでのお支払いを受け付けています。入金や返金はStripeの管理画面で確認できます。",
    action: "Stripeの管理画面を開く",
  },
}

const PaymentsPage = () => {
  const { data, isPending, isError } = useQuery({
    queryKey: ["payment-account"],
    queryFn: () => sdk.client.fetch<{ status: Status }>("/admin/payment-account"),
  })
  const onboard = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ url: string }>("/admin/payment-account/onboarding", {
        method: "POST",
      }),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: () => toast.error("Stripeに接続できませんでした。もう一度お試しください。"),
  })
  const status = data && STATUS[data.status]

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h1">お支払いの受け取り</Heading>
        {status && (
          <Badge size="2xsmall" color={status.color}>
            {status.label}
          </Badge>
        )}
      </div>
      <div className="flex flex-col items-start gap-y-4 px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          {isPending
            ? "読み込み中"
            : isError
              ? "状況を確認できませんでした。ページを再読み込みしてください。"
              : status?.text}
        </Text>
        {status && (
          <Button
            size="small"
            variant={data.status === "ready" ? "secondary" : "primary"}
            isLoading={onboard.isPending}
            onClick={() =>
              data.status === "ready"
                ? window.open("https://dashboard.stripe.com", "_blank", "noopener")
                : onboard.mutate()
            }
          >
            {status.action}
          </Button>
        )}
      </div>
      <div className="px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          代金はお店のStripeアカウントに直接入ります。Stripeのカード決済手数料（国内カードは
          {formatRate(CARD_FEE_RATE_BPS)}）と、商品ごとに設定したプラットフォーム手数料は、お支払いのたびに自動で差し引かれます。
        </Text>
        <Text size="small" className="text-ui-fg-subtle mt-2">
          注文をキャンセルすると、お客様に全額が自動で返金されます。返金はお店のStripe残高から支払われ、カード決済手数料とプラットフォーム手数料はお店に戻りません。
        </Text>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "お支払いの受け取り" })

export default PaymentsPage
