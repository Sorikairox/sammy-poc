import type { Order } from "../domain/order.js";

/** Every read names the tenant and the buyer: there is no way to ask for someone else's order. */
export abstract class OrderRepository {
  /**
   * Stores the order, unless this buyer already has one for the same request at
   * this shop. Returns whichever is stored. Must be atomic.
   */
  abstract saveOnce(order: Order): Promise<Order>;
  abstract findByRequest(tenantId: string, buyerId: string, requestId: string): Promise<Order | null>;
  abstract findById(tenantId: string, buyerId: string, orderId: string): Promise<Order | null>;
  /** The money is taken. Doing it again changes nothing, nor does it for a cancelled order. */
  abstract markPaid(tenantId: string, orderId: string): Promise<void>;
  /** Newest first. */
  abstract list(tenantId: string, buyerId: string): Promise<Order[]>;
}
