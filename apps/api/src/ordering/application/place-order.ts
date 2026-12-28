import { randomUUID } from "node:crypto";
import type { MenuCatalog } from "../../catalog/application/menu-catalog.port.js";
import type { CommissionLedger } from "../../commission/application/commission-ledger.port.js";
import { calculateCommission } from "../../commission/domain/commission.js";
import type { Clock } from "../../shared/clock.port.js";
import { DomainError } from "../../shared/domain-error.js";
import type { Tenant } from "../../tenancy/domain/tenant.js";
import { type Order, priceLines, totalOf } from "../domain/order.js";
import { pickupSlots } from "../domain/pickup-slots.js";
import type { OrderRepository } from "./order-repository.port.js";
import type { PaymentGateway } from "./payment-gateway.port.js";

export interface PlaceOrderCommand {
  tenant: Tenant;
  buyerId: string;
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

  async execute({ tenant, buyerId, requestId, pickupAt, lines: wanted }: PlaceOrderCommand): Promise<Order> {
    const existing = await this.orders.findByRequest(tenant.id, buyerId, requestId);
    if (existing) return existing;

    const now = this.clock.now();
    if (!pickupSlots(tenant, now).some((slot) => slot.getTime() === pickupAt.getTime())) {
      throw new DomainError("invalid", "This pickup time is no longer available");
    }

    const lines = priceLines(await this.catalog.list(tenant.id), wanted);
    const total = totalOf(lines);
    const commission = calculateCommission(lines);

    await this.payments.charge({
      tenantId: tenant.id,
      currency: tenant.currency,
      amount: total,
      platformFee: commission.amount,
      idempotencyKey: `${tenant.id}:${buyerId}:${requestId}`,
    });

    const order = await this.orders.saveOnce({
      id: randomUUID(),
      tenantId: tenant.id,
      buyerId,
      requestId,
      status: "placed",
      currency: tenant.currency,
      lines,
      total,
      placedAt: now,
      pickupAt,
    });
    await this.ledger.record({
      ...commission,
      tenantId: tenant.id,
      orderId: order.id,
      currency: tenant.currency,
      recordedAt: now,
    });
    return order;
  }
}
