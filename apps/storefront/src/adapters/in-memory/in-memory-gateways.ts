import type { BuyerResponse, OrderResponse } from "@sammy/contracts";
import { GatewayError, type Gateways } from "../../application/ports";
import { openDemoPaymentForm } from "./demo-payment-form";
import { demoShops } from "./demo-shops";

const QUARTER_HOUR = 15 * 60_000;

/** "kumo.localhost" is the shop "kumo". */
const slugFrom = (hostname: string) => hostname.split(".")[0];

/** Makes every call take a while, as a network would, so loading animations can be seen. */
export function withLatency(gateways: Gateways, milliseconds: number): Gateways {
  const slow = <T extends object>(gateway: T): T =>
    new Proxy(gateway, {
      get: (target, name) => {
        const method = Reflect.get(target, name);
        if (typeof method !== "function") return method;
        return async (...args: unknown[]) => {
          await new Promise((resolve) => setTimeout(resolve, milliseconds));
          return method.apply(target, args);
        };
      },
    });
  const { shop, account, orders, payments } = gateways;
  return { shop: slow(shop), account: slow(account), orders: slow(orders), payments: slow(payments) };
}

/** A whole backend in the page's memory. Reloading the page forgets everything. */
export function createInMemoryGateways(hostname: string, now = () => new Date()): Gateways {
  const demo = demoShops[slugFrom(hostname)];
  const accounts = new Map<string, { buyer: BuyerResponse; password: string }>();
  const orders = new Map<string, { buyerId: string; order: OrderResponse }>();
  let signedIn: BuyerResponse | null = null;

  const requireBuyer = () => {
    if (!signedIn) throw new GatewayError("ログインしてください");
    return signedIn.id;
  };

  return {
    shop: {
      get: async () => demo?.shop ?? null,
      menu: async () => demo.menu,
      pickupSlots: async () => {
        const first = Math.ceil((now().getTime() + 10 * 60_000) / QUARTER_HOUR) * QUARTER_HOUR;
        return Array.from({ length: 8 }, (_, index) => new Date(first + index * QUARTER_HOUR).toISOString());
      },
    },
    account: {
      current: async () => signedIn,
      signUp: async ({ name, email, password }) => {
        const key = email.toLowerCase();
        if (accounts.has(key)) throw new GatewayError("このメールアドレスはすでに登録されています");
        const buyer = { id: crypto.randomUUID(), name, email: key };
        accounts.set(key, { buyer, password });
        signedIn = buyer;
        return buyer;
      },
      signIn: async ({ email, password }) => {
        const account = accounts.get(email.toLowerCase());
        if (account?.password !== password) throw new GatewayError("メールアドレスまたはパスワードが正しくありません");
        signedIn = account.buyer;
        return account.buyer;
      },
      signOut: async () => {
        signedIn = null;
      },
    },
    orders: {
      place: async ({ requestId, pickupAt, lines: wanted }) => {
        const buyerId = requireBuyer();
        // The request's id doubles as the order's, so repeating a request changes nothing.
        const existing = orders.get(requestId);
        if (existing) return { order: existing.order };
        const lines = wanted.map(({ itemId, quantity }) => {
          const item = demo.menu.find(({ id }) => id === itemId);
          if (!item) throw new GatewayError("カートの商品が販売終了または売り切れになりました");
          return { itemId, name: item.name, quantity, unitPrice: item.price };
        });
        const order: OrderResponse = {
          id: requestId,
          status: "placed",
          placedAt: now().toISOString(),
          pickupAt,
          currency: demo.shop.currency,
          total: lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
          lines,
        };
        orders.set(order.id, { buyerId, order });
        return { order };
      },
      list: async () => {
        const buyerId = requireBuyer();
        return [...orders.values()]
          .filter((entry) => entry.buyerId === buyerId)
          .map((entry) => entry.order)
          .reverse();
      },
      get: async (id) => {
        const buyerId = requireBuyer();
        const entry = orders.get(id);
        return entry?.buyerId === buyerId ? entry.order : null;
      },
    },
    payments: { open: openDemoPaymentForm },
  };
}
