import { OrderRepository } from "../../application/order-repository.port.js";
import type { Order } from "../../domain/order.js";

export class InMemoryOrderRepository extends OrderRepository {
  private readonly orders: Order[] = [];

  async saveOnce(order: Order): Promise<Order> {
    const existing = this.find(order.tenantId, order.buyerId, ({ requestId }) => requestId === order.requestId);
    if (existing) return existing;
    this.orders.push(order);
    return order;
  }

  async findByRequest(tenantId: string, buyerId: string, requestId: string): Promise<Order | null> {
    return this.find(tenantId, buyerId, (order) => order.requestId === requestId);
  }

  async findById(tenantId: string, buyerId: string, orderId: string): Promise<Order | null> {
    return this.find(tenantId, buyerId, (order) => order.id === orderId);
  }

  async markPaid(tenantId: string, orderId: string): Promise<void> {
    const order = this.orders.find((order) => order.tenantId === tenantId && order.id === orderId);
    if (order && order.status !== "cancelled") order.isPaid = true;
  }

  async list(tenantId: string, buyerId: string): Promise<Order[]> {
    return this.orders.filter((order) => order.tenantId === tenantId && order.buyerId === buyerId).reverse();
  }

  private find(tenantId: string, buyerId: string, matches: (order: Order) => boolean): Order | null {
    return (
      this.orders.find((order) => order.tenantId === tenantId && order.buyerId === buyerId && matches(order)) ?? null
    );
  }
}
