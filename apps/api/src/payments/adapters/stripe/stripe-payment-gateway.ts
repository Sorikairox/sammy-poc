import Stripe from "stripe";
import { DomainError } from "../../../shared/domain-error.js";
import { type Payment, PaymentGateway, type PaymentRequest } from "../../application/payment-gateway.port.js";
import type { StripeAccountStore } from "./stripe-account-store.js";

const STATUS: Partial<Record<Stripe.PaymentIntent.Status, Payment["status"]>> = {
  requires_action: "needs-authentication",
  requires_capture: "authorized",
  succeeded: "captured",
};

/**
 * Direct charges: every payment is created in the shop's own Stripe account.
 * Stripe takes its fee from the shop's part, and moves `application_fee_amount`
 * to our account.
 */
export class StripePaymentGateway extends PaymentGateway {
  constructor(
    private readonly stripe: Stripe,
    private readonly accounts: StripeAccountStore,
  ) {
    super();
  }

  async authorize(request: PaymentRequest, token: string): Promise<Payment> {
    const { tenantId, buyerId, requestId, currency, amount, platformFee } = request;
    const stripeAccount = await this.accounts.accountOf(tenantId);
    if (!stripeAccount) throw new DomainError("invalid", "このお店は現在、注文を受け付けていません");
    try {
      const intent = await this.stripe.paymentIntents.create(
        {
          amount,
          currency: currency.toLowerCase(),
          // Stripe refuses a fee of zero.
          ...(platformFee > 0 && { application_fee_amount: platformFee }),
          capture_method: "manual",
          allowed_payment_method_types: ["card"],
          confirm: true,
          confirmation_token: token,
          use_stripe_sdk: true,
          metadata: { buyerId, requestId },
        },
        { stripeAccount, idempotencyKey: `${tenantId}:${buyerId}:${requestId}:${token}` },
      );
      return toPayment(tenantId, intent);
    } catch (error) {
      if (error instanceof Stripe.errors.StripeCardError) {
        throw new DomainError("invalid", "カードが承認されませんでした。別のカードでお試しください");
      }
      throw error;
    }
  }

  async find(tenantId: string, paymentId: string): Promise<Payment | null> {
    const stripeAccount = await this.accounts.accountOf(tenantId);
    if (!stripeAccount) return null;
    try {
      return toPayment(tenantId, await this.stripe.paymentIntents.retrieve(paymentId, {}, { stripeAccount }));
    } catch (error) {
      if (error instanceof Stripe.errors.StripeInvalidRequestError && error.statusCode === 404) return null;
      throw error;
    }
  }

  async capture(tenantId: string, paymentId: string): Promise<void> {
    if (await this.hasStatus(tenantId, paymentId, "captured")) return;
    try {
      await this.stripe.paymentIntents.capture(paymentId, {}, await this.account(tenantId));
    } catch (error) {
      // Someone else may have captured it in the meantime.
      if (!(await this.hasStatus(tenantId, paymentId, "captured"))) throw error;
    }
  }

  async cancel(tenantId: string, paymentId: string): Promise<void> {
    const payment = await this.find(tenantId, paymentId);
    if (!payment || payment.status === "captured" || payment.status === "failed") return;
    await this.stripe.paymentIntents.cancel(paymentId, {}, await this.account(tenantId));
  }

  private async hasStatus(tenantId: string, paymentId: string, status: Payment["status"]): Promise<boolean> {
    return (await this.find(tenantId, paymentId))?.status === status;
  }

  private async account(tenantId: string): Promise<{ stripeAccount: string }> {
    const stripeAccount = await this.accounts.accountOf(tenantId);
    if (!stripeAccount) throw new Error(`${tenantId} has no Stripe account`);
    return { stripeAccount };
  }
}

function toPayment(tenantId: string, intent: Stripe.PaymentIntent): Payment {
  const status = STATUS[intent.status] ?? "failed";
  return {
    id: intent.id,
    tenantId,
    buyerId: intent.metadata.buyerId ?? "",
    requestId: intent.metadata.requestId ?? "",
    currency: intent.currency.toUpperCase(),
    amount: intent.amount,
    platformFee: intent.application_fee_amount ?? 0,
    status,
    clientSecret: status === "needs-authentication" ? intent.client_secret : null,
  };
}
