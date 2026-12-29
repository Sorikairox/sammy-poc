/**
 * The HTTP contract between the API and the storefronts.
 *
 * Everything here is public to buyers. Costs, profit and commission belong to
 * the API's domain and must never be added to these types.
 */
import { z } from "zod";

/** Integer amount in the currency's smallest unit: 650 is ¥650, since yen has none smaller. */
export type MinorUnits = number;

// ---------------------------------------------------------------- Shop

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i, "Expected a #rrggbb color");

export const paletteSchema = z.object({
  background: hexColor,
  surface: hexColor,
  text: hexColor,
  mutedText: hexColor,
  primary: hexColor,
  onPrimary: hexColor,
  accent: hexColor,
});
export type Palette = z.infer<typeof paletteSchema>;

export const motionSchema = z.object({
  /** How content arrives on screen. */
  entrance: z.enum(["fade", "rise", "pop", "unfold"]),
  /** Shown while something loads: a coffee cup filling up, flames, or plain dots. */
  loading: z.enum(["cup", "flame", "dots"]),
  /** Played when the add-to-cart button is pressed. */
  addToCart: z.enum(["splash", "sparks", "bounce"]),
  /** Background scene behind the shop's name. */
  ambient: z.enum(["none", "steam", "embers", "petals"]),
  /** Multiplies every duration: 0.5 is twice as fast, 2 is twice as slow. */
  tempo: z.number().min(0.5).max(2),
});
export type Motion = z.infer<typeof motionSchema>;

export interface ShopResponse {
  slug: string;
  name: string;
  tagline: string;
  /** ISO 4217, upper case. */
  currency: string;
  timeZone: string;
  pickupAddress: string;
  theme: { palette: Palette; motion: Motion };
}

// ---------------------------------------------------------------- Menu

export interface MenuItemResponse {
  id: string;
  name: string;
  description: string;
  category: string;
  price: MinorUnits;
  soldOut: boolean;
}

export interface MenuResponse {
  items: MenuItemResponse[];
}

export interface PickupSlotsResponse {
  /** ISO 8601 instants, in order. */
  slots: string[];
}

// ---------------------------------------------------------------- Orders

export const placeOrderSchema = z.object({
  /** Generated once per checkout. Sending it again returns the same order. */
  requestId: z.uuid(),
  pickupAt: z.iso.datetime(),
  lines: z
    .array(z.object({ itemId: z.string().min(1), quantity: z.number().int().min(1).max(50) }))
    .min(1)
    .max(50),
  /** Payment details, as a token from the payment form. Or the payment the buyer has just authenticated. */
  payment: z.union([
    z.strictObject({ token: z.string().min(1).max(200) }),
    z.strictObject({ id: z.string().regex(/^[\w-]{1,200}$/) }),
  ]),
});
export type PlaceOrderRequest = z.infer<typeof placeOrderSchema>;

export type OrderStatus = "placed" | "preparing" | "ready" | "collected" | "cancelled";

export interface OrderResponse {
  id: string;
  status: OrderStatus;
  placedAt: string;
  pickupAt: string;
  currency: string;
  total: MinorUnits;
  lines: { itemId: string; name: string; quantity: number; unitPrice: MinorUnits }[];
}

/** `authenticate`: the bank wants the buyer to confirm (3-D Secure). Then send the order again, with the payment's id. */
export type PlaceOrderResponse =
  | { order: OrderResponse }
  | { authenticate: { paymentId: string; clientSecret: string } };

/** What to collect payment details with. `none`: this shop can't be paid yet. */
export type PaymentOptionsResponse =
  | { provider: "stripe"; publishableKey: string; accountId: string }
  | { provider: "demo" }
  | { provider: "none" };

// ---------------------------------------------------------------- Buyer account (one for all shops)

export const signUpSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  password: z.string().min(10).max(200),
});
export type SignUpRequest = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});
export type SignInRequest = z.infer<typeof signInSchema>;

export interface BuyerResponse {
  id: string;
  name: string;
  email: string;
}
