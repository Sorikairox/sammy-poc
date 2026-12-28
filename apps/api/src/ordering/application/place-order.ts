import { randomUUID } from "node:crypto";
import { calculateCommission } from "@sammy/commission";
import type { MenuCatalog } from "../../catalog/application/menu-catalog.port.js";
import type { CommissionLedger } from "../../commission/application/commission-ledger.port.js";
import type { Buyer } from "../../identity/domain/buyer.js";
import type { Clock } from "../../shared/clock.port.js";
import { DomainError } from "../../shared/domain-error.js";
import type { Tenant } from "../../tenancy/domain/tenant.js";
import { type Order, priceLines, totalOf } from "../domain/order.js";
import { pickupSlots } from "../domain/pickup-slots.js";
import type { OrderRepository } from "./order-repository.port.js";
import type { PaymentGateway } from "./payment-gateway.port.js";

export interface PlaceOrderCommand {
  tenant: Tenant;
  buyer: Buyer;
  requestId: string;
  pickupAt: Date;
  lines: { itemId: string; quantity: number }[];
}

export class PlaceOrder {
  constructor(
    private readonly catalog: MenuCatalog,
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly ledger: CommissionLedger,
    private readonly clock: Clock,
  ) {}

  async execute(command: PlaceOrderCommand): Promise<Order> {
    const { tenant, buyer, requestId } = command;
    const order = (await this.orders.findByRequest(tenant.id, buyer.id, requestId)) ?? (await this.place(command));

    // Also for an order that was already there: the first attempt may have stopped
    // right before this. Recording twice changes nothing.
    await this.ledger.record({
      ...calculateCommission(order.lines),
      tenantId: tenant.id,
      orderId: order.id,
      currency: order.currency,
      recordedAt: this.clock.now(),
    });
    return order;
  }

  private async place({ tenant, buyer, requestId, pickupAt, lines: wanted }: PlaceOrderCommand): Promise<Order> {
    const now = this.clock.now();
    if (!pickupSlots(tenant, now).some((slot) => slot.getTime() === pickupAt.getTime())) {
      throw new DomainError("invalid", "This pickup time is no longer available");
    }

    const lines = priceLines(await this.catalog.list(tenant.id), wanted);
    const total = totalOf(lines);

    await this.payments.charge({
      tenantId: tenant.id,
      currency: tenant.currency,
      amount: total,
      platformFee: calculateCommission(lines).amount,
      idempotencyKey: `${tenant.id}:${buyer.id}:${requestId}`,
    });

    return this.orders.saveOnce({
      id: randomUUID(),
      tenantId: tenant.id,
      buyerId: buyer.id,
      buyerName: buyer.name,
      requestId,
      status: "placed",
      currency: tenant.currency,
      lines,
      total,
      placedAt: now,
      pickupAt,
    });
  }
}
