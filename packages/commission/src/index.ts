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

export interface Sale {
  quantity: number;
  /** What the buyer pays, tax included. */
  unitPrice: number;
  unitCost: number;
  taxRateBps: number;
  commissionRateBps: number;
}

export interface Commission {
  /** What the buyer paid, tax included. */
  revenue: number;
  tax: number;
  cost: number;
  /** The margin: revenue without tax, minus cost. Negative when sold at a loss. */
  profit: number;
  /** What the platform takes. */
  amount: number;
}

/**
 * Each product pays its own rate on its own margin after tax. A product sold at
 * a loss pays nothing, and doesn't lower what the others pay: its rate is the
 * shop's choice, so a high one could otherwise cancel the whole commission.
 */
export function calculateCommission(sales: Sale[]): Commission {
  const total = { revenue: 0, tax: 0, cost: 0, profit: 0 };
  let share = 0;
  for (const { quantity, unitPrice, unitCost, taxRateBps, commissionRateBps } of sales) {
    const revenue = unitPrice * quantity;
    const tax = revenue - Math.round((revenue * 10_000) / (10_000 + taxRateBps));
    const cost = unitCost * quantity;
    const profit = revenue - tax - cost;
    total.revenue += revenue;
    total.tax += tax;
    total.cost += cost;
    total.profit += profit;
    share += Math.max(0, profit) * commissionRateBps;
  }
  return { ...total, amount: Math.round(share / 10_000) };
}

// ---------------------------------------------------------------- Card fees

export interface CardFee {
  rateBps: number;
  /** Per payment, so an order of three items pays it once. */
  fixed: number;
}

/**
 * Stripe's standard fee for a domestic card, by the shop's country. An estimate:
 * foreign cards and currency conversion cost more, negotiated rates less.
 *
 * From https://stripe.com/pricing and https://stripe.com/en-jp/pricing, read in
 * December 2026. Check the page before adding a country.
 */
const STRIPE_CARD_FEES: Record<string, CardFee> = {
  JP: { rateBps: 360, fixed: 0 },
  US: { rateBps: 290, fixed: 30 },
};

/** `null` for a country we have no figures for. Say so rather than show a zero. */
export function stripeCardFee(country: string): CardFee | null {
  return STRIPE_CARD_FEES[country.toUpperCase()] ?? null;
}

export interface Earnings extends Commission {
  cardFee: number | null;
  /** The shop's margin after our commission and, when known, the card fee. */
  left: number;
}

/** What one payment for these sales leaves the shop. Card fees apply to the full price, tax included. */
export function calculateEarnings(sales: Sale[], fee: CardFee | null): Earnings {
  const commission = calculateCommission(sales);
  const cardFee = fee && Math.round((commission.revenue * fee.rateBps) / 10_000) + fee.fixed;
  return { ...commission, cardFee, left: commission.profit - commission.amount - (cardFee ?? 0) };
}

// ---------------------------------------------------------------- Money

/** 2 for USD, 0 for JPY. */
export function minorUnitDigits(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Medusa stores 4.75; everything else here works with 475. */
export function toMinorUnits(amount: number, currency: string): number {
  return Math.round(amount * 10 ** minorUnitDigits(currency));
}

export function fromMinorUnits(amount: number, currency: string): number {
  return amount / 10 ** minorUnitDigits(currency);
}
