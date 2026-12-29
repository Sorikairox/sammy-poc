import { randomUUID } from "node:crypto";
import { DomainError } from "../../../shared/domain-error.js";
import { type Payment, PaymentGateway, type PaymentRequest, type RefundStatus } from "../../application/payment-gateway.port.js";

/**
 * Accepts every payment and remembers it. The tokens "decline" and
 * "authenticate" do what they say, as Stripe's test cards do.
 */
export class InMemoryPaymentGateway extends PaymentGateway {
  private readonly byToken = new Map<string, Payment>();
  private readonly refunded = new Set<string>();

  async authorize(request: PaymentRequest, token: string): Promise<Payment> {
    if (token.startsWith("decline")) throw new DomainError("invalid", "カードが承認されませんでした");
    const key = `${request.tenantId}:${request.buyerId}:${request.requestId}:${token}`;
    const id = `payment_${randomUUID()}`;
    const payment: Payment = token.startsWith("authenticate")
      ? { ...request, id, status: "needs-authentication", clientSecret: `${id}_secret` }
      : { ...request, id, status: "authorized", clientSecret: null };
    if (!this.byToken.has(key)) this.byToken.set(key, payment);
    return { ...this.byToken.get(key)! };
  }

  async find(tenantId: string, paymentId: string): Promise<Payment | null> {
    const payment = this.get(tenantId, paymentId);
    return payment ? { ...payment } : null;
  }

  async capture(tenantId: string, paymentId: string): Promise<void> {
    const payment = this.get(tenantId, paymentId);
    if (payment?.status !== "authorized" && payment?.status !== "captured") throw new Error("Nothing to capture");
    payment.status = "captured";
  }

  async cancel(tenantId: string, paymentId: string): Promise<void> {
    const payment = this.get(tenantId, paymentId);
    if (payment && payment.status !== "captured") payment.status = "failed";
  }

  /** Orders may outlive this memory. Play money from before a restart needs no giving back. */
  async refund(tenantId: string, paymentId: string): Promise<void> {
    await this.cancel(tenantId, paymentId);
    this.refunded.add(`${tenantId}:${paymentId}`);
  }

  async refundStatus(tenantId: string, paymentId: string): Promise<RefundStatus> {
    const isBack = this.refunded.has(`${tenantId}:${paymentId}`) || this.get(tenantId, paymentId)?.status === "failed";
    return isBack ? "done" : "none";
  }

  /** What the buyer's bank would do. */
  authenticate(paymentId: string): void {
    const payment = this.payments.find(({ id }) => id === paymentId);
    if (payment?.status === "needs-authentication") Object.assign(payment, { status: "authorized", clientSecret: null });
  }

  get payments(): Payment[] {
    return [...this.byToken.values()];
  }

  private get(tenantId: string, paymentId: string): Payment | undefined {
    return this.payments.find((payment) => payment.tenantId === tenantId && payment.id === paymentId);
  }
}
