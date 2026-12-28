/**
 * - `none`: the shop hasn't started.
 * - `incomplete`: something is missing, or being verified.
 * - `ready`: buyers can pay.
 */
export type PaymentAccountStatus = "none" | "incomplete" | "ready";

/** What a browser needs to collect payment details for one shop. Public. */
export type CheckoutOptions =
  | { provider: "stripe"; publishableKey: string; accountId: string }
  | { provider: "demo" };

export interface OnboardingRequest {
  tenantId: string;
  shopName: string;
  currency: string;
  ownerEmail: string;
  /** Where the owner comes back to. */
  returnUrl: string;
}

/** Each shop's own merchant account, where its buyers' money goes. */
export abstract class PaymentAccounts {
  abstract status(tenantId: string): Promise<PaymentAccountStatus>;
  /** Opens the account the first time. Returns where the owner continues; the address works once, for minutes. */
  abstract onboard(request: OnboardingRequest): Promise<string>;
  /** `null` while the shop can't be paid. */
  abstract checkoutOptions(tenantId: string): Promise<CheckoutOptions | null>;
}
