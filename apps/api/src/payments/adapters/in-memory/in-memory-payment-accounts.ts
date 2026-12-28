import {
  type CheckoutOptions,
  type OnboardingRequest,
  type PaymentAccountStatus,
  PaymentAccounts,
} from "../../application/payment-accounts.port.js";

/** Every shop can be paid, in play money. */
export class InMemoryPaymentAccounts extends PaymentAccounts {
  async status(): Promise<PaymentAccountStatus> {
    return "ready";
  }

  async onboard({ returnUrl }: OnboardingRequest): Promise<string> {
    return returnUrl;
  }

  async checkoutOptions(): Promise<CheckoutOptions> {
    return { provider: "demo" };
  }
}
