import { createContext, use } from "react";
import type { ShopResponse } from "@sammy/contracts";
import { GatewayError, type Gateways } from "../application/ports";

export const GatewaysContext = createContext<Gateways | null>(null);
export const ShopContext = createContext<ShopResponse | null>(null);

export function useGateways(): Gateways {
  const gateways = use(GatewaysContext);
  if (!gateways) throw new Error("GatewaysContext is missing");
  return gateways;
}

export function useShop(): ShopResponse {
  const shop = use(ShopContext);
  if (!shop) throw new Error("ShopContext is missing");
  return shop;
}

export function messageFor(error: Error): string {
  return error instanceof GatewayError ? error.message : "Something went wrong on our side. Try again in a moment.";
}
