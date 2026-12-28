import {
  type CardFee,
  type Earnings,
  fromMinorUnits,
  minorUnitDigits,
} from "@sammy/commission"
import { Text } from "@medusajs/ui"

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(
    fromMinorUnits(amount, currency)
  )

export const formatRate = (rateBps: number) => `${rateBps / 100}%`

/** "4.75" for 475 in USD: what the shop owner types. */
export const toInput = (amount: number, currency: string) =>
  fromMinorUnits(amount, currency).toFixed(minorUnitDigits(currency))

const Row = ({
  label,
  value,
  isTotal,
}: {
  label: string
  value: string
  isTotal?: boolean
}) => (
  <div className="flex items-center justify-between gap-x-4">
    <Text
      size="small"
      leading="compact"
      weight={isTotal ? "plus" : "regular"}
      className={isTotal ? undefined : "text-ui-fg-subtle"}
    >
      {label}
    </Text>
    <Text size="small" leading="compact" weight={isTotal ? "plus" : "regular"}>
      {value}
    </Text>
  </div>
)

/** From what the buyer pays to what is left for the shop. */
export const EarningsBreakdown = ({
  earnings,
  currency,
  commissionLabel = "Platform commission",
}: {
  earnings: Earnings
  currency: string
  commissionLabel?: string
}) => {
  const money = (amount: number) => formatMoney(amount, currency)
  return (
    <div className="flex flex-col gap-y-2">
      <Row label="Buyer pays" value={money(earnings.revenue)} />
      <Row label="Sales tax" value={money(-earnings.tax)} />
      <Row label="Your cost" value={money(-earnings.cost)} />
      <Row label="Margin" value={money(earnings.profit)} />
      <Row label={commissionLabel} value={money(-earnings.amount)} />
      {earnings.cardFee === null ? (
        <Row label="Card fee (Stripe)" value="Not known for your country" />
      ) : (
        <Row label="Card fee (Stripe, estimate)" value={money(-earnings.cardFee)} />
      )}
      <Row
        label={earnings.cardFee === null ? "Left for you, before card fees" : "Left for you"}
        value={money(earnings.left)}
        isTotal
      />
    </div>
  )
}

export const cardFeeNote = (fee: CardFee | null, currency: string) =>
  fee
    ? `Stripe's standard fee for a domestic card: ${formatRate(fee.rateBps)}${
        fee.fixed ? ` + ${formatMoney(fee.fixed, currency)} per order` : ""
      }. Foreign cards cost more.`
    : null
