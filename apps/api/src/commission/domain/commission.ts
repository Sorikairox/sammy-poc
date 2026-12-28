/** The platform's share, in basis points: 5% of the shop's profit, not of its sales. */
export const COMMISSION_RATE_BPS = 500;

export interface Commission {
  /** All amounts in minor units. */
  revenue: number;
  cost: number;
  profit: number;
  rateBps: number;
  amount: number;
}

export interface SoldLine {
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

/**
 * Profit is taken over the whole order, so an item sold at a loss reduces the
 * commission on the others. An order without profit costs the shop nothing.
 */
export function calculateCommission(lines: SoldLine[], rateBps = COMMISSION_RATE_BPS): Commission {
  const revenue = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const cost = lines.reduce((sum, line) => sum + line.unitCost * line.quantity, 0);
  const profit = revenue - cost;
  const amount = Math.round((Math.max(0, profit) * rateBps) / 10_000);
  return { revenue, cost, profit, rateBps, amount };
}
