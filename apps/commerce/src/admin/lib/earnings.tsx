import {
  type Commission,
  fromMinorUnits,
  leftForShop,
  minorUnitDigits,
} from "@sammy/commission"
import { Text } from "@medusajs/ui"
import { useText } from "./text"

export const formatMoney = (amount: number, currency: string, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    // Otherwise "JP¥" in English.
    currencyDisplay: "narrowSymbol",
  })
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

/** What a refunded order costs the shop: neither Stripe nor the platform gives its fee back. */
export const RefundBreakdown = ({
  commission,
  currency,
}: {
  commission: Commission
  currency: string
}) => {
  const { t, locale } = useText()
  const money = (amount: number) => formatMoney(amount, currency, locale)
  return (
    <div className="flex flex-col gap-y-2">
      <Row label={t("earnings.refunded")} value={money(commission.revenue)} />
      <Row label={t("earnings.cardFee")} value={money(-commission.cardFee)} />
      <Row label={t("earnings.commission")} value={money(-commission.amount)} />
      <Row
        label={t("earnings.refundCost")}
        value={money(-commission.cardFee - commission.amount)}
        isTotal
      />
    </div>
  )
}

/** From what the buyer pays to what is left for the shop. */
export const EarningsBreakdown = ({
  commission,
  currency,
  commissionLabel,
}: {
  commission: Commission
  currency: string
  commissionLabel?: string
}) => {
  const { t, locale } = useText()
  const money = (amount: number) => formatMoney(amount, currency, locale)
  return (
    <div className="flex flex-col gap-y-2">
      <Row label={t("earnings.price")} value={money(commission.revenue)} />
      <Row label={t("earnings.tax")} value={money(-commission.tax)} />
      <Row label={t("earnings.cost")} value={money(-commission.cost)} />
      <Row label={t("earnings.profit")} value={money(commission.profit)} />
      <Row label={t("earnings.cardFee")} value={money(-commission.cardFee)} />
      <Row
        label={commissionLabel ?? t("earnings.commission")}
        value={money(-commission.amount)}
      />
      <Row label={t("earnings.left")} value={money(leftForShop(commission))} isTotal />
    </div>
  )
}
