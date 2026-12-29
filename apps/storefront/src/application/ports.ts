import type {
  BuyerResponse,
  MenuItemResponse,
  MinorUnits,
  OrderResponse,
  Palette,
  PlaceOrderRequest,
  PlaceOrderResponse,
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
    place(request: PlaceOrderRequest): Promise<PlaceOrderResponse>;
    list(): Promise<OrderResponse[]>;
    get(id: string): Promise<OrderResponse | null>;
  };
  payments: {
    /** `null` when this shop can't be paid yet. */
    open(request: PaymentFormRequest): Promise<PaymentForm | null>;
  };
}

export interface PaymentFormRequest {
  amount: MinorUnits;
  currency: string;
  /** The form may live in a frame, where the shop's styles don't reach. */
  palette: Palette;
}

/** Fields for the buyer's payment details, drawn by whoever processes the payment. */
export interface PaymentForm {
  mount(container: HTMLElement): void;
  unmount(): void;
  /** Checks the details while the buyer can still see them. They stay in the form. */
  check(): Promise<void>;
  /** Checks the details and turns them into something the API can charge, once. */
  tokenize(): Promise<string>;
  /** Lets the buyer confirm with their bank (3-D Secure). */
  authenticate(clientSecret: string): Promise<void>;
}

/** A failure whose message is written for the buyer. Anything else is shown as a generic error. */
export class GatewayError extends Error {}
