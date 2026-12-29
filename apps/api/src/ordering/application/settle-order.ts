import { calculateCommission } from "@sammy/commission";
import type { CommissionLedger } from "../../commission/application/commission-ledger.port.js";
import type { PaymentGateway } from "../../payments/application/payment-gateway.port.js";
import type { Clock } from "../../shared/clock.port.js";
import type { Order } from "../domain/order.js";
import type { OrderRepository } from "./order-repository.port.js";

/** Takes the money for a stored order, records our commission, and tells the shop it is paid. Doing it again changes nothing. */
export class SettleOrder {
  constructor(
    private readonly orders: OrderRepository,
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
    if (!order.isPaid) await this.orders.markPaid(order.tenantId, order.id);
  }
}
