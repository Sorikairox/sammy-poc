import {
  type Commission,
  fromMinorUnits,
  leftForShop,
  minorUnitDigits,
} from "@sammy/commission"
import { Text } from "@medusajs/ui"

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("ja-JP", { style: "currency", currency })
    .format(fromMinorUnits(amount, currency))
    .replace("￥", "¥")

export const formatRate = (rateBps: number) => `${rateBps / 100}%`

/** What the shop owner types: "480" in yen. */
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
  commission,
  currency,
  commissionLabel = "プラットフォーム手数料",
}: {
  commission: Commission
  currency: string
  commissionLabel?: string
}) => {
  const money = (amount: number) => formatMoney(amount, currency)
  return (
    <div className="flex flex-col gap-y-2">
      <Row label="販売価格（税込）" value={money(commission.revenue)} />
      <Row label="消費税" value={money(-commission.tax)} />
      <Row label="原価" value={money(-commission.cost)} />
      <Row label="粗利（税抜）" value={money(commission.profit)} />
      <Row label="カード決済手数料（目安）" value={money(-commission.cardFee)} />
      <Row label={commissionLabel} value={money(-commission.amount)} />
      <Row label="お店に残る金額" value={money(leftForShop(commission))} isTotal />
    </div>
  )
}
