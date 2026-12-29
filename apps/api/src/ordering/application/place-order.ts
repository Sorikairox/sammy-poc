import { randomUUID } from "node:crypto";
import { calculateCommission } from "@sammy/commission";
import type { MenuCatalog } from "../../catalog/application/menu-catalog.port.js";
import type { Buyer } from "../../identity/domain/buyer.js";
import type { Payment, PaymentGateway, PaymentRequest } from "../../payments/application/payment-gateway.port.js";
import type { Clock } from "../../shared/clock.port.js";
import { DomainError } from "../../shared/domain-error.js";
import type { Tenant } from "../../tenancy/domain/tenant.js";
import { type Order, priceLines, totalOf } from "../domain/order.js";
import { pickupSlots } from "../domain/pickup-slots.js";
import type { OrderRepository } from "./order-repository.port.js";
import type { SettleOrder } from "./settle-order.js";

export interface PlaceOrderCommand {
  tenant: Tenant;
  buyer: Buyer;
  requestId: string;
  pickupAt: Date;
  lines: { itemId: string; quantity: number }[];
  /** New payment details, or a payment the buyer has just authenticated. */
  payment: { token: string } | { id: string };
}

export type PlaceOrderResult = { order: Order } | { authenticate: { paymentId: string; clientSecret: string } };

/**
 * Holds the money, stores the order, then takes the money. In this order, nobody
 * pays for an order that doesn't exist. `RecoverPayment` finishes what stops halfway.
 */
export class PlaceOrder {
  constructor(
    private readonly catalog: MenuCatalog,
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly settle: SettleOrder,
    private readonly clock: Clock,
  ) {}

  async execute(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    const { tenant, buyer, requestId, pickupAt } = command;
    const existing = await this.orders.findByRequest(tenant.id, buyer.id, requestId);
    if (existing) return this.finish(existing);

    const now = this.clock.now();
    if (!pickupSlots(tenant, now).some((slot) => slot.getTime() === pickupAt.getTime())) {
      throw new DomainError("invalid", "この受け取り時間は選べなくなりました。別の時間をお選びください");
    }
    const lines = priceLines(await this.catalog.list(tenant.id), command.lines);
    const total = totalOf(lines);
    const payment = await this.pay(command.payment, {
      tenantId: tenant.id,
      buyerId: buyer.id,
      requestId,
      currency: tenant.currency,
      amount: total,
      platformFee: calculateCommission(lines).amount,
    });
    if (payment.clientSecret) return { authenticate: { paymentId: payment.id, clientSecret: payment.clientSecret } };
    if (payment.status !== "authorized") throw new DomainError("invalid", "お支払いを確認できませんでした。もう一度お試しください");

    const stored = await this.orders.saveOnce({
      id: randomUUID(),
      tenantId: tenant.id,
      buyerId: buyer.id,
      buyerName: buyer.name,
      requestId,
      paymentId: payment.id,
      status: "placed",
      isPaid: false,
      currency: tenant.currency,
      lines,
      total,
      placedAt: now,
      pickupAt,
    });
    // The same request was sent twice at once, and the other one won.
    if (stored.paymentId !== payment.id) await this.payments.cancel(tenant.id, payment.id);
    return this.finish(stored);
  }

  private async finish(order: Order): Promise<PlaceOrderResult> {
    await this.settle.execute(order);
    return { order };
  }

  private async pay(means: PlaceOrderCommand["payment"], wanted: PaymentRequest): Promise<Payment> {
    if ("token" in means) return this.payments.authorize(wanted, means.token);

    const payment = await this.payments.find(wanted.tenantId, means.id);
    if (payment?.buyerId !== wanted.buyerId || payment.requestId !== wanted.requestId) {
      throw new DomainError("invalid", "お支払いを確認できませんでした。もう一度お試しください");
    }
    // The shop changed a price or a cost while the buyer was with their bank.
    if (
      payment.amount !== wanted.amount ||
      payment.platformFee !== wanted.platformFee ||
      payment.currency !== wanted.currency
    ) {
      await this.payments.cancel(wanted.tenantId, payment.id);
      throw new DomainError("invalid", "メニューの内容が変わりました。ページを再読み込みしてからもう一度お試しください");
    }
    return payment;
  }
}
