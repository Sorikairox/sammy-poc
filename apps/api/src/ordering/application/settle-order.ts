import { calculateCommission } from "@sammy/commission";
import type { CommissionLedger } from "../../commission/application/commission-ledger.port.js";
import type { PaymentGateway } from "../../payments/application/payment-gateway.port.js";
import type { Clock } from "../../shared/clock.port.js";
import type { Order } from "../domain/order.js";

/** Takes the money for a stored order, and records our commission. Doing it again changes nothing. */
export class SettleOrder {
  constructor(
    private readonly payments: PaymentGateway,
    private readonly ledger: CommissionLedger,
    private readonly clock: Clock,
  ) {}

  async execute(order: Order): Promise<void> {
    if (order.status === "cancelled") {
      // Its hold is released. When the money was taken first, our commission stays.
      const payment = await this.payments.find(order.tenantId, order.paymentId);
      if (payment?.status !== "captured") return;
    } else {
      await this.payments.capture(order.tenantId, order.paymentId);
    }
    await this.ledger.record({
      ...calculateCommission(order.lines),
      tenantId: order.tenantId,
      orderId: order.id,
      currency: order.currency,
      recordedAt: this.clock.now(),
    });
  }
}
