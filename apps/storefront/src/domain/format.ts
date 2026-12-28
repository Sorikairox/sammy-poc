import type { MinorUnits } from "@sammy/contracts";

/** The product is made for Japan. A shop's currency is its own setting: see `ShopResponse.currency`. */
const LOCALE = "ja-JP";

/** The currency decides how many digits are minor: none in yen, so 650 is ¥650. */
export function formatMoney(amount: MinorUnits, currency: string): string {
  const format = new Intl.NumberFormat(LOCALE, { style: "currency", currency });
  // Japanese formatting uses a full-width yen sign, which our typeface doesn't have.
  return format.format(amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2)).replace("￥", "¥");
}

/** Pickup times are always shown on the shop's clock, wherever the buyer is. */
export function formatTime(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(instant));
}

export function formatDay(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, weekday: "short", month: "long", day: "numeric" }).format(
    new Date(instant),
  );
}
