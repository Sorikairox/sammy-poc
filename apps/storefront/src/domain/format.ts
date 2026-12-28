import type { MinorUnits } from "@sammy/contracts";

/** 650 is ¥650 in yen but $6.50 in dollars: the currency decides how many digits are minor. */
export function formatMoney(amount: MinorUnits, currency: string, locale?: string): string {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency });
  return format.format(amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
}

/** Pickup times are always shown on the shop's clock, wherever the buyer is. */
export function formatTime(instant: string, timeZone: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(instant));
}

export function formatDay(instant: string, timeZone: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone, weekday: "long", month: "long", day: "numeric" }).format(
    new Date(instant),
  );
}
