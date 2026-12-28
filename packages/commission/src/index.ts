/**
 * What a sale is worth: tax, the shop's margin, our commission and card fees.
 *
 * Shared by the API, which charges, and by each shop's Medusa, which shows the
 * shop owner the same numbers. Never import it in the storefront: buyers don't
 * see any of this.
 *
 * Amounts are integers in the currency's minor unit. Rates are integers in basis
 * points: 500 is 5%.
 */

/** What we suggest when a shop sets a product up: 5% of its margin. */
export const SUGGESTED_COMMISSION_RATE_BPS = 500;
/** Shops may choose another rate per product, but not below 3%. */
export const MINIMUM_COMMISSION_RATE_BPS = 300;

export function isValidCommissionRate(rateBps: number): boolean {
  return Number.isInteger(rateBps) && rateBps >= MINIMUM_COMMISSION_RATE_BPS && rateBps <= 10_000;
}

/**
 * Stripe's standard fee for a card issued in Japan: 3.6% of the full price, tax
 * included. From https://stripe.com/jp/payments/pricing, December 2026.
 *
 * An estimate, and it has to be one: our commission is part of the charge, before
 * Stripe tells us its real fee. Foreign cards and PayPay cost more.
 */
export const CARD_FEE_RATE_BPS = 360;

export interface Sale {
  quantity: number;
  /** What the buyer pays, tax included. */
  unitPrice: number;
  unitCost: number;
  taxRateBps: number;
  cardFeeRateBps: number;
  commissionRateBps: number;
}

export interface Commission {
  /** What the buyer paid, tax included. */
  revenue: number;
  tax: number;
  cost: number;
  /** The margin: revenue without tax, minus cost. Negative when sold at a loss. */
  profit: number;
  cardFee: number;
  /** What the platform takes. */
  amount: number;
}

/**
 * Each product pays its own rate on what its margin after tax leaves once the
 * card fee is paid. When that is nothing it pays nothing, and doesn't lower what
 * the others pay: its rate is the shop's choice, so a high one could otherwise
 * cancel the whole commission.
 */
export function calculateCommission(sales: Sale[]): Commission {
  const total = { revenue: 0, tax: 0, cost: 0, profit: 0 };
  // In basis points of a minor unit, to round each of them only once.
  let cardFee = 0;
  let amount = 0;
  for (const sale of sales) {
    const revenue = sale.unitPrice * sale.quantity;
    const tax = revenue - Math.round((revenue * 10_000) / (10_000 + sale.taxRateBps));
    const cost = sale.unitCost * sale.quantity;
    const profit = revenue - tax - cost;
    const fee = revenue * sale.cardFeeRateBps;
    total.revenue += revenue;
    total.tax += tax;
    total.cost += cost;
    total.profit += profit;
    cardFee += fee;
    amount += (Math.max(0, profit * 10_000 - fee) * sale.commissionRateBps) / 10_000;
  }
  return { ...total, cardFee: Math.round(cardFee / 10_000), amount: Math.round(amount / 10_000) };
}

/** What the shop keeps: its margin after the card fee and our commission. */
export function leftForShop({ profit, cardFee, amount }: Commission): number {
  return profit - cardFee - amount;
}

// ---------------------------------------------------------------- Money

/** 0 for JPY, 2 for most others. */
export function minorUnitDigits(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Medusa stores decimals: 4.75 where everything else here works with 475. The same number in yen. */
export function toMinorUnits(amount: number, currency: string): number {
  return Math.round(amount * 10 ** minorUnitDigits(currency));
}

export function fromMinorUnits(amount: number, currency: string): number {
  return amount / 10 ** minorUnitDigits(currency);
}
