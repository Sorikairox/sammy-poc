import type {
  BuyerResponse,
  MenuResponse,
  OrderResponse,
  PaymentOptionsResponse,
  PickupSlotsResponse,
  ShopResponse,
} from "@sammy/contracts";
import { GatewayError, type Gateways, type PaymentForm, type PaymentFormRequest } from "../../application/ports";

/** Errors the API words for buyers name one of these. Everything else is technical. */
const BUYER_ERRORS = ["not-found", "invalid", "conflict", "unauthorized", "closed"];

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function errorFrom(response: Response): Promise<Error> {
  const body: { message?: unknown; error?: unknown } = await response.json().catch(() => ({}));
  if (typeof body.message === "string" && BUYER_ERRORS.includes(String(body.error))) {
    return new GatewayError(body.message);
  }
  if (response.status === 429) return new GatewayError("試行回数が多すぎます。1分ほど待ってからもう一度お試しください。");
  return new HttpError(response.status, `The API answered ${response.status}`);
}

type Options<P extends PaymentOptionsResponse["provider"]> = Extract<PaymentOptionsResponse, { provider: P }>;

/** The API says which one a shop uses. */
export interface PaymentForms {
  stripe(options: Options<"stripe">, request: PaymentFormRequest): Promise<PaymentForm>;
  demo(): Promise<PaymentForm>;
}

/**
 * Talks to the API on the page's own origin. The browser then sends the shop's
 * subdomain and the session cookie by itself, so neither appears here.
 */
export function createHttpGateways(paymentForms: PaymentForms): Gateways {
  async function send(path: string, init?: RequestInit): Promise<Response> {
    const response = await fetch(`/api${path}`, init);
    if (!response.ok) throw await errorFrom(response);
    return response;
  }

  const get = async <T>(path: string): Promise<T> => (await send(path)).json();

  /** `null` instead of an error when the API answers with `status`. */
  const getUnless = async <T>(status: number, path: string): Promise<T | null> => {
    try {
      return await get<T>(path);
    } catch (error) {
      if (error instanceof HttpError && error.status === status) return null;
      throw error;
    }
  };

  const post = (path: string, body: object = {}) =>
    send(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  return {
    shop: {
      get: () => getUnless<ShopResponse>(404, "/shop"),
      menu: async () => (await get<MenuResponse>("/menu")).items,
      pickupSlots: async () => (await get<PickupSlotsResponse>("/pickup-slots")).slots,
    },
    account: {
      current: () => getUnless<BuyerResponse>(401, "/auth/me"),
      signUp: async (request) => (await post("/auth/sign-up", request)).json(),
      signIn: async (request) => (await post("/auth/sign-in", request)).json(),
      signOut: async () => {
        await post("/auth/sign-out");
      },
    },
    orders: {
      place: async (request) => {
        try {
          return await (await post("/orders", request)).json();
        } catch (error) {
          if (error instanceof HttpError && error.status === 401) throw new GatewayError("ログインしてください");
          throw error;
        }
      },
      list: () => get<OrderResponse[]>("/orders"),
      get: (id) => getUnless<OrderResponse>(404, `/orders/${encodeURIComponent(id)}`),
    },
    payments: {
      open: async (request) => {
        const options = await get<PaymentOptionsResponse>("/payment-options");
        if (options.provider === "none") return null;
        return options.provider === "stripe" ? paymentForms.stripe(options, request) : paymentForms.demo();
      },
    },
  };
}
