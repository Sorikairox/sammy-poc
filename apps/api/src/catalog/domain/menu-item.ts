import { isValidCommissionRate, MINIMUM_COMMISSION_RATE_BPS } from "@sammy/commission";
import { DomainError } from "../../shared/domain-error.js";

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  /** What the buyer pays, tax included, in minor units. */
  price: number;
  /**
   * What the item costs the shop, in minor units. Required: without it there is
   * no profit to take a commission on, and treating it as zero would charge the
   * shop on its full sales price.
   */
  cost: number;
  /** Basis points. */
  taxRateBps: number;
  /** Our part of the margin on this item, in basis points. The shop chooses it. */
  commissionRateBps: number;
  /** How many are left to sell. `null` when nobody counts them. */
  stock: number | null;
}

/** Buyers still see it on the menu, and can't order it. */
export const isSoldOut = ({ stock }: MenuItem): boolean => stock !== null && stock <= 0;

export function createMenuItem(item: MenuItem): MenuItem {
  if (!isValidCommissionRate(item.commissionRateBps)) {
    throw new DomainError("invalid", `The commission must be at least ${MINIMUM_COMMISSION_RATE_BPS / 100}%`);
  }
  return item;
}
