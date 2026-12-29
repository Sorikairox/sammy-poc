export interface PaymentRequest {
  tenantId: string;
  buyerId: string;
  requestId: string;
  currency: string;
  /** What the buyer pays, in minor units. */
  amount: number;
  /** The part of `amount` the platform keeps. The shop receives the rest, and pays the card fee from it. */
  platformFee: number;
}

export interface Payment extends PaymentRequest {
  id: string;
  /**
   * - `needs-authentication`: the buyer must confirm with their bank (3-D Secure).
   * - `authorized`: the money is held, not taken.
   * - `captured`: the money is taken.
   */
  status: "needs-authentication" | "authorized" | "captured" | "failed";
  /** For the buyer's browser to continue with, while authentication is needed. */
  clientSecret: string | null;
}

/**
 * Whether the buyer has the whole amount back.
 * - `none`: not all of it, and nothing is on its way.
 * - `pending`: it leaves once the shop's balance covers it.
 */
export type RefundStatus = "none" | "pending" | "done";

/** Money goes straight to the shop's own merchant account. The platform's fee leaves it in the same payment. */
export abstract class PaymentGateway {
  /**
   * Holds the money, with payment details the browser turned into `token`. The
   * same token holds it once. Throws a DomainError for the buyer when declined.
   */
  abstract authorize(request: PaymentRequest, token: string): Promise<Payment>;
  abstract find(tenantId: string, paymentId: string): Promise<Payment | null>;
  /** Takes the held money. Doing it again changes nothing. */
  abstract capture(tenantId: string, paymentId: string): Promise<void>;
  /** Gives held money back. Never cancels a captured payment. */
  abstract cancel(tenantId: string, paymentId: string): Promise<void>;
  /**
   * Gives the buyer everything back, whether the money is held or taken. The
   * shop pays for it: the platform keeps its fee. Doing it again changes nothing.
   */
  abstract refund(tenantId: string, paymentId: string): Promise<void>;
  abstract refundStatus(tenantId: string, paymentId: string): Promise<RefundStatus>;
}
