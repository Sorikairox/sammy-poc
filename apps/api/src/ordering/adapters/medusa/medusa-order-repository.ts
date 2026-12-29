import { type MedusaClient, MedusaError } from "../../../shared/medusa/medusa-client.js";
import { OrderRepository } from "../../application/order-repository.port.js";
import type { Order } from "../../domain/order.js";

type StoredOrder = Omit<Order, "tenantId" | "placedAt" | "pickupAt"> & { placedAt: string; pickupAt: string };

/** Orders live in the shop's own Medusa, where the shop sees and fulfils them. */
export class MedusaOrderRepository extends OrderRepository {
  constructor(private readonly medusa: MedusaClient) {
    super();
  }

  async saveOnce({ tenantId, ...order }: Order): Promise<Order> {
    const { id, buyerId, buyerName, requestId, paymentId, placedAt, pickupAt, lines } = order;
    const stored = await this.medusa.post<{ order: StoredOrder }>(tenantId, "/orders", {
      id,
      buyerId,
      buyerName,
      requestId,
      paymentId,
      placedAt,
      pickupAt,
      lines,
    });
    return toOrder(tenantId, stored.order);
  }

  async findByRequest(tenantId: string, buyerId: string, requestId: string): Promise<Order | null> {
    const [order] = await this.find(tenantId, { buyer_id: buyerId, request_id: requestId });
    return order ?? null;
  }

  async findById(tenantId: string, buyerId: string, orderId: string): Promise<Order | null> {
    try {
      const path = `/orders/${encodeURIComponent(orderId)}`;
      const { order } = await this.medusa.get<{ order: StoredOrder }>(tenantId, path, { buyer_id: buyerId });
      return toOrder(tenantId, order);
    } catch (error) {
      if (error instanceof MedusaError && error.status === 404) return null;
      throw error;
    }
  }

  async markPaid(tenantId: string, orderId: string): Promise<void> {
    await this.medusa.post(tenantId, `/orders/${encodeURIComponent(orderId)}/payment`, {});
  }

  list(tenantId: string, buyerId: string): Promise<Order[]> {
    return this.find(tenantId, { buyer_id: buyerId });
  }

  private async find(tenantId: string, query: Record<string, string>): Promise<Order[]> {
    const { orders } = await this.medusa.get<{ orders: StoredOrder[] }>(tenantId, "/orders", query);
    return orders.map((order) => toOrder(tenantId, order));
  }
}

function toOrder(tenantId: string, order: StoredOrder): Order {
  return { ...order, tenantId, placedAt: new Date(order.placedAt), pickupAt: new Date(order.pickupAt) };
}
