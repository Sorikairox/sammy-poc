import {
  calculateEarnings,
  type CardFee,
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
import { cardFeeNote, EarningsBreakdown, formatRate, toInput } from "../lib/earnings"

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
  card_fee: CardFee | null
  rate_bps: number | null
  variants: Variant[]
}

const NOT_ON_MENU: Record<string, string> = {
  price: "Add a price",
  tax: "Set your tax rate in Settings, Tax Regions",
  cost: "Add its cost",
  commission: "Save the commission",
  unpublished: "Publish the product",
  "sold-out": "Sold out",
}

/** `null` for anything that isn't a plain, positive number. */
const parse = (value: string) => {
  const number = Number(value.trim().replace(",", "."))
  return value.trim() && Number.isFinite(number) && number >= 0 ? number : null
}

const CommissionForm = ({
  productId,
  data,
}: {
  productId: string
  data: CommissionResponse
}) => {
  const { currency, variants, card_fee: cardFee } = data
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
      toast.success("Cost and commission saved")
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
          Platform commission, % of your margin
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
            ? `We suggest ${formatRate(SUGGESTED_COMMISSION_RATE_BPS)}. You can change it, down to ${formatRate(MINIMUM_COMMISSION_RATE_BPS)}.`
            : `The commission must be at least ${formatRate(MINIMUM_COMMISSION_RATE_BPS)}.`}
        </Text>
      </div>

      {variants.map((variant) => {
        const { id, title, price, tax_rate_bps: taxRateBps } = variant
        const cost = costOf(id)
        return (
          <div key={id} className="grid gap-6 px-6 py-4 md:grid-cols-2">
            <div className="flex flex-col gap-y-2">
              <Label size="small" weight="plus" htmlFor={`cost-${id}`}>
                {variants.length > 1 ? `${title}: what it costs you` : "What it costs you"} ({currency})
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
                    Not on your menu: {NOT_ON_MENU[variant.not_on_menu]}
                  </Badge>
                ) : (
                  <Badge size="2xsmall" color="green">
                    On your menu
                  </Badge>
                )}
              </div>
            </div>
            {price !== null && taxRateBps !== null && cost !== null && isRateValid ? (
              <EarningsBreakdown
                currency={currency}
                commissionLabel={`Platform commission (${formatRate(rateBps)})`}
                earnings={calculateEarnings(
                  [
                    {
                      quantity: 1,
                      unitPrice: price,
                      unitCost: cost,
                      taxRateBps,
                      commissionRateBps: rateBps,
                    },
                  ],
                  cardFee
                )}
              />
            ) : (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                Fill in the price, tax rate, cost and commission to see what is left for you.
              </Text>
            )}
          </div>
        )
      })}

      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          For one item sold on its own. {cardFeeNote(cardFee, currency)}
        </Text>
        <Button
          size="small"
          type="submit"
          disabled={!isRateValid || !isComplete}
          isLoading={save.isPending}
        >
          Save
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
        <Heading level="h2">Cost and commission</Heading>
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
            {isPending ? "Loading" : (error?.message ?? "Add a variant first.")}
          </Text>
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details" })

export default ProductCommissionWidget
