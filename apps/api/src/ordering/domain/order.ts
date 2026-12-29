import { CARD_FEE_RATE_BPS, type Sale } from "@sammy/commission";
import type { MenuItem } from "../../catalog/domain/menu-item.js";
import { DomainError } from "../../shared/domain-error.js";

export type OrderStatus = "placed" | "preparing" | "ready" | "collected" | "cancelled";

/** Prices, costs and rates are copied from the menu, so later menu changes don't rewrite history. */
export interface OrderLine extends Sale {
  itemId: string;
  name: string;
}

export interface Order {
  id: string;
  tenantId: string;
  buyerId: string;
  /** The shop calls it out at the counter. */
  buyerName: string;
  requestId: string;
  paymentId: string;
  status: OrderStatus;
  /** Whether the shop sees it as paid. */
  isPaid: boolean;
  currency: string;
  lines: OrderLine[];
  total: number;
  placedAt: Date;
  pickupAt: Date;
}

export function priceLines(menu: MenuItem[], wanted: { itemId: string; quantity: number }[]): OrderLine[] {
  return wanted.map(({ itemId, quantity }) => {
    const item = menu.find(({ id }) => id === itemId);
    if (!item) throw new DomainError("invalid", "カートの商品が販売終了または売り切れになりました");
    return {
      itemId,
      name: item.name,
      quantity,
      unitPrice: item.price,
      unitCost: item.cost,
      taxRateBps: item.taxRateBps,
      cardFeeRateBps: CARD_FEE_RATE_BPS,
      commissionRateBps: item.commissionRateBps,
    };
  });
}

export function totalOf(lines: OrderLine[]): number {
  return lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
}
