import type { PaymentGateway } from "../../payments/application/payment-gateway.port.js";
import type { Clock } from "../../shared/clock.port.js";
import type { OrderRepository } from "./order-repository.port.js";
import type { SettleOrder } from "./settle-order.js";

/** How long a buyer's browser gets to finish an order after the bank said yes. */
const PATIENCE = 10 * 60_000;

/**
 * For payments nobody finishes the job for: we stopped between storing an order,
 * taking its money and telling the shop, or the buyer closed the page.
 */
export class RecoverPayment {
  constructor(
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly settle: SettleOrder,
    private readonly clock: Clock,
  ) {}

  /** `retry` means it is too early to tell. */
  async execute(tenantId: string, paymentId: string, authorizedAt: Date): Promise<"done" | "retry"> {
    const payment = await this.payments.find(tenantId, paymentId);
    if (payment?.status !== "authorized" && payment?.status !== "captured") return "done";
    // The shop may take other payments with its account. Those aren't ours to touch.
    if (!payment.buyerId || !payment.requestId) return "done";

    const order = await this.orders.findByRequest(tenantId, payment.buyerId, payment.requestId);
    if (order?.paymentId === paymentId && order.status !== "cancelled") {
      await this.settle.execute(order);
    } else if (payment.status === "captured") {
      return "done";
    } else if (!order && this.clock.now().getTime() - authorizedAt.getTime() < PATIENCE) {
      return "retry";
    } else {
      await this.payments.cancel(tenantId, paymentId);
    }
    return "done";
  }
}
