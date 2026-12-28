import type Stripe from "stripe";
import {
  type CheckoutOptions,
  type OnboardingRequest,
  type PaymentAccountStatus,
  PaymentAccounts,
} from "../../application/payment-accounts.port.js";
import type { StripeAccountStore } from "./stripe-account-store.js";

/**
 * Stripe Connect. The shop is the merchant: it has the full Stripe dashboard,
 * and Stripe collects its fees and any losses from the shop, not from us.
 * Stripe doesn't let these responsibilities change once an account exists.
 */
export class StripePaymentAccounts extends PaymentAccounts {
  constructor(
    private readonly stripe: Stripe,
    private readonly accounts: StripeAccountStore,
    private readonly publishableKey: string,
  ) {
    super();
  }

  async status(tenantId: string): Promise<PaymentAccountStatus> {
    const accountId = await this.accounts.accountOf(tenantId);
    if (!accountId) return "none";
    const account = await this.stripe.v2.core.accounts.retrieve(accountId, { include: ["configuration.merchant"] });
    const cards = account.configuration?.merchant?.capabilities?.card_payments;
    return cards?.status === "active" ? "ready" : "incomplete";
  }

  async onboard(request: OnboardingRequest): Promise<string> {
    const account = (await this.accounts.accountOf(request.tenantId)) ?? (await this.open(request));
    const { url } = await this.stripe.v2.core.accountLinks.create({
      account,
      use_case: {
        type: "account_onboarding",
        account_onboarding: {
          // The settings page itself: its button makes a new link when this one has expired.
          refresh_url: request.returnUrl,
          return_url: request.returnUrl,
        },
      },
    });
    return url;
  }

  async checkoutOptions(tenantId: string): Promise<CheckoutOptions | null> {
    if ((await this.status(tenantId)) !== "ready") return null;
    const accountId = await this.accounts.accountOf(tenantId);
    return accountId ? { provider: "stripe", publishableKey: this.publishableKey, accountId } : null;
  }

  private async open({ tenantId, shopName, currency, ownerEmail }: OnboardingRequest): Promise<string> {
    const { id } = await this.stripe.v2.core.accounts.create(
      {
        display_name: shopName,
        contact_email: ownerEmail,
        dashboard: "full",
        identity: { country: "jp" },
        defaults: {
          currency: currency.toLowerCase(),
          locales: ["ja-JP"],
          responsibilities: { fees_collector: "stripe", losses_collector: "stripe" },
        },
        configuration: {
          merchant: {
            // In Japan, JCB is asked for separately from the other card brands.
            capabilities: { card_payments: { requested: true }, jcb_payments: { requested: true } },
          },
        },
        metadata: { tenantId },
      },
      { idempotencyKey: `account:${tenantId}` },
    );
    await this.accounts.save(tenantId, id);
    return id;
  }
}
