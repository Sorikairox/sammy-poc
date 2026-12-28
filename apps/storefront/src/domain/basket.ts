import type { MenuItemResponse } from "@sammy/contracts";

export interface BasketLine {
  item: MenuItemResponse;
  quantity: number;
}

export type Basket = readonly BasketLine[];

export const emptyBasket: Basket = [];

/** The API's own limit per line. */
const MAX_QUANTITY = 50;

/** Adds to what is there; a negative `change` takes away. Lines never drop below one: they go. */
export function changeQuantity(basket: Basket, item: MenuItemResponse, change: number): Basket {
  const current = quantityOf(basket, item.id);
  const quantity = Math.min(MAX_QUANTITY, current + change);
  if (quantity <= 0) return basket.filter((line) => line.item.id !== item.id);
  if (current === 0) return [...basket, { item, quantity }];
  return basket.map((line) => (line.item.id === item.id ? { ...line, quantity } : line));
}

export function quantityOf(basket: Basket, itemId: string): number {
  return basket.find((line) => line.item.id === itemId)?.quantity ?? 0;
}

export function countOf(basket: Basket): number {
  return basket.reduce((sum, line) => sum + line.quantity, 0);
}

export function totalOf(basket: Basket): number {
  return basket.reduce((sum, line) => sum + line.item.price * line.quantity, 0);
}
