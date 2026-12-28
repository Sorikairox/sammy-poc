import type { MenuItem } from "../../catalog/domain/menu-item.js";
import { DomainError } from "../../shared/domain-error.js";

export type OrderStatus = "placed" | "preparing" | "ready" | "collected";

/** Prices and costs are copied from the menu, so later menu changes don't rewrite history. */
export interface OrderLine {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

export interface Order {
  id: string;
  tenantId: string;
  buyerId: string;
  requestId: string;
  status: OrderStatus;
  currency: string;
  lines: OrderLine[];
  total: number;
  placedAt: Date;
  pickupAt: Date;
}

export function priceLines(menu: MenuItem[], wanted: { itemId: string; quantity: number }[]): OrderLine[] {
  return wanted.map(({ itemId, quantity }) => {
    const item = menu.find(({ id }) => id === itemId);
    if (!item) throw new DomainError("invalid", `"${itemId}" is not on the menu`);
    return { itemId, name: item.name, quantity, unitPrice: item.price, unitCost: item.cost };
  });
}

export function totalOf(lines: OrderLine[]): number {
  return lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
}
