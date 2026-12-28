import type {
  BuyerResponse,
  MenuItemResponse,
  OrderResponse,
  PlaceOrderRequest,
  ShopResponse,
  SignInRequest,
  SignUpRequest,
} from "@sammy/contracts";

/**
 * What the storefront needs from the outside world. The shop is never an
 * argument: adapters are created for one shop, from the page's address.
 */
export interface Gateways {
  shop: {
    /** `null` when there is no shop at this address. */
    get(): Promise<ShopResponse | null>;
    menu(): Promise<MenuItemResponse[]>;
    pickupSlots(): Promise<string[]>;
  };
  account: {
    /** `null` when nobody is signed in. */
    current(): Promise<BuyerResponse | null>;
    signUp(request: SignUpRequest): Promise<BuyerResponse>;
    signIn(request: SignInRequest): Promise<BuyerResponse>;
    signOut(): Promise<void>;
  };
  orders: {
    place(request: PlaceOrderRequest): Promise<OrderResponse>;
    list(): Promise<OrderResponse[]>;
    get(id: string): Promise<OrderResponse | null>;
  };
}

/** A failure whose message is written for the buyer. Anything else is shown as a generic error. */
export class GatewayError extends Error {}
