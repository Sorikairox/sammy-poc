import {
  calculateCommission,
  CARD_FEE_RATE_BPS,
  isValidCommissionRate,
  MINIMUM_COMMISSION_RATE_BPS,
  SUGGESTED_COMMISSION_RATE_BPS,
  toMinorUnits,
} from "@sammy/commission"
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import { EarningsBreakdown, formatRate, toInput } from "../lib/earnings"

type Variant = {
  id: string
  title: string
  price: number | null
  cost: number | null
  tax_rate_bps: number | null
  not_on_menu: string | null
}

type CommissionResponse = {
  currency: string
  rate_bps: number | null
  variants: Variant[]
}

const NOT_ON_MENU: Record<string, string> = {
  price: "価格を設定してください",
  tax: "設定の税地域で税率を設定してください",
  cost: "原価を入力してください",
  commission: "手数料を保存してください",
  unpublished: "商品を公開してください",
  "sold-out": "売り切れ",
}

/** `null` for anything that isn't a plain, positive number. Accepts "1,200" and full-width "１２００". */
const parse = (value: string) => {
  const plain = value.normalize("NFKC").replace(/,/g, "").trim()
  const number = Number(plain)
  return plain && Number.isFinite(number) && number >= 0 ? number : null
}

const CommissionForm = ({
  productId,
  data,
}: {
  productId: string
  data: CommissionResponse
}) => {
  const { currency, variants } = data
  const queryClient = useQueryClient()
  const [rate, setRate] = useState(
    String((data.rate_bps ?? SUGGESTED_COMMISSION_RATE_BPS) / 100)
  )
  const [costs, setCosts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      variants.map(({ id, cost }) => [id, cost === null ? "" : toInput(cost, currency)])
    )
  )

  const rateNumber = parse(rate)
  const rateBps = rateNumber === null ? Number.NaN : Math.round(rateNumber * 100)
  const isRateValid = isValidCommissionRate(rateBps)
  const costOf = (id: string) => {
    const cost = parse(costs[id] ?? "")
    return cost === null ? null : toMinorUnits(cost, currency)
  }
  const isComplete = variants.every(({ id }) => costOf(id) !== null)

  const save = useMutation({
    mutationFn: () =>
      sdk.client.fetch<CommissionResponse>(`/admin/products/${productId}/commission`, {
        method: "POST",
        body: {
          rate_bps: rateBps,
          costs: variants.map(({ id }) => ({ variant_id: id, cost: costOf(id) })),
        },
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["product-commission", productId], saved)
      toast.success("原価と手数料を保存しました")
    },
    onError: (error) => toast.error(error.message),
  })

  return (
    <form
      className="divide-y"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate()
      }}
    >
      <div className="flex flex-col gap-y-2 px-6 py-4">
        <Label size="small" weight="plus" htmlFor="commission-rate">
          プラットフォーム手数料（粗利からカード決済手数料を引いた額に対する%）
        </Label>
        <Input
          id="commission-rate"
          className="w-32"
          inputMode="decimal"
          value={rate}
          aria-invalid={!isRateValid}
          aria-describedby="commission-rate-hint"
          onChange={(event) => setRate(event.target.value)}
        />
        <Text
          id="commission-rate-hint"
          size="small"
          leading="compact"
          className={isRateValid ? "text-ui-fg-subtle" : "text-ui-fg-error"}
        >
          {isRateValid || (rateNumber !== null && rateNumber > 100)
            ? `おすすめは${formatRate(SUGGESTED_COMMISSION_RATE_BPS)}です。${formatRate(MINIMUM_COMMISSION_RATE_BPS)}以上で自由に変更できます。`
            : `手数料は${formatRate(MINIMUM_COMMISSION_RATE_BPS)}以上にしてください。`}
        </Text>
      </div>

      {variants.map((variant) => {
        const { id, title, price, tax_rate_bps: taxRateBps } = variant
        const cost = costOf(id)
        return (
          <div key={id} className="grid gap-6 px-6 py-4 md:grid-cols-2">
            <div className="flex flex-col gap-y-2">
              <Label size="small" weight="plus" htmlFor={`cost-${id}`}>
                {variants.length > 1 ? `${title}の原価` : "原価"}（{currency === "JPY" ? "円" : currency}）
              </Label>
              <Input
                id={`cost-${id}`}
                className="w-32"
                inputMode="decimal"
                value={costs[id] ?? ""}
                onChange={(event) => setCosts({ ...costs, [id]: event.target.value })}
              />
              <div>
                {variant.not_on_menu ? (
                  <Badge size="2xsmall" color="orange">
                    メニューに非表示：{NOT_ON_MENU[variant.not_on_menu]}
                  </Badge>
                ) : (
                  <Badge size="2xsmall" color="green">
                    メニューに表示中
                  </Badge>
                )}
              </div>
            </div>
            {price !== null && taxRateBps !== null && cost !== null && isRateValid ? (
              <EarningsBreakdown
                currency={currency}
                commissionLabel={`プラットフォーム手数料（${formatRate(rateBps)}）`}
                commission={calculateCommission([
                  {
                    quantity: 1,
                    unitPrice: price,
                    unitCost: cost,
                    taxRateBps,
                    cardFeeRateBps: CARD_FEE_RATE_BPS,
                    commissionRateBps: rateBps,
                  },
                ])}
              />
            ) : (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                価格、税率、原価、手数料を入力すると、お店に残る金額が表示されます。
              </Text>
            )}
          </div>
        )
      })}

      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          1点だけ販売した場合の金額です。カード決済手数料は、Stripeの国内カードの標準料率（
          {formatRate(CARD_FEE_RATE_BPS)}）による目安です。
        </Text>
        <Button
          size="small"
          type="submit"
          className="shrink-0 whitespace-nowrap"
          disabled={!isRateValid || !isComplete}
          isLoading={save.isPending}
        >
          保存
        </Button>
      </div>
    </form>
  )
}

const ProductCommissionWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const { data, isPending, error } = useQuery({
    queryKey: ["product-commission", product.id],
    queryFn: () =>
      sdk.client.fetch<CommissionResponse>(`/admin/products/${product.id}/commission`),
  })

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">原価と手数料</Heading>
      </div>
      {data?.variants.length ? (
        // Starts over when variants are added or removed.
        <CommissionForm
          key={data.variants.map(({ id }) => id).join()}
          productId={product.id}
          data={data}
        />
      ) : (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {isPending ? "読み込み中" : (error?.message ?? "先にバリエーションを追加してください。")}
          </Text>
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details" })

export default ProductCommissionWidget
