import type { MenuItemResponse } from "@sammy/contracts";
import { createContext, type ReactNode, use, useMemo, useState } from "react";
import { type Basket, changeQuantity, emptyBasket } from "../domain/basket";

interface BasketState {
  basket: Basket;
  change(item: MenuItemResponse, by: number): void;
  clear(): void;
}

const BasketContext = createContext<BasketState | null>(null);

export function BasketProvider({ children }: { children: ReactNode }) {
  const [basket, setBasket] = useState(emptyBasket);
  const state = useMemo<BasketState>(
    () => ({
      basket,
      change: (item, by) => setBasket((current) => changeQuantity(current, item, by)),
      clear: () => setBasket(emptyBasket),
    }),
    [basket],
  );
  return <BasketContext value={state}>{children}</BasketContext>;
}

export function useBasket(): BasketState {
  const state = use(BasketContext);
  if (!state) throw new Error("BasketProvider is missing");
  return state;
}
