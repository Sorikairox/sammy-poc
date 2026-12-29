import { MINIMUM_COMMISSION_RATE_BPS } from "@sammy/commission"

const minimum = `${MINIMUM_COMMISSION_RATE_BPS / 100}%`

/**
 * Errors that shop owners read. Throw the Japanese one: workflows only pass an
 * error's text on, so `translateMessage` looks the English one up by it.
 */
export const MESSAGES = {
  orderNotFound: { ja: "注文が見つかりません。", en: "Order not found." },
  productNotFound: { ja: "商品が見つかりません。", en: "Product not found." },
  orderCancelled: {
    ja: "この注文は、キャンセルまたは返金済みです。",
    en: "This order has been cancelled or refunded.",
  },
  orderUnpaid: {
    ja: "この注文は、お支払いがまだ完了していません。",
    en: "This order hasn't been paid yet.",
  },
  noPickupOption: {
    ja: "店頭受け取りの設定が見つかりません。",
    en: "The shop isn't set up for pickup.",
  },
  notAllReady: {
    ja: "先に、すべての商品を準備完了にしてください。",
    en: "Mark all items as ready first.",
  },
  commissionRate: {
    ja: `手数料は${minimum}以上100%以下にしてください`,
    en: `The commission must be between ${minimum} and 100%.`,
  },
  refundUnconfirmed: {
    ja: "返金を確認できなかったため、注文はキャンセルされていません。もう一度キャンセルしてください。二重に返金されることはありません。",
    en: "The refund couldn't be confirmed, so the order isn't cancelled. Please cancel it again. The customer won't be refunded twice.",
  },
  fullRefundOnly: {
    ja: "ここでは全額の返金のみできます。一部だけ返金する場合は、Stripeの管理画面をご利用ください。",
    en: "Only full refunds are possible here. For a partial refund, use your Stripe dashboard.",
  },
} as const

const ENGLISH = new Map<string, string>(
  Object.values(MESSAGES).map(({ ja, en }) => [ja, en])
)

/** `language` is the admin's choice. As in the admin, only Japanese has its own wording. */
export const translateMessage = (message: string, language = "ja") =>
  language === "ja" ? message : (ENGLISH.get(message) ?? message)
