import { type Charge, PaymentGateway } from "../../application/payment-gateway.port.js";

/** Accepts every payment and remembers it. */
export class InMemoryPaymentGateway extends PaymentGateway {
  private readonly byKey = new Map<string, Charge>();

  async charge(charge: Charge): Promise<void> {
    if (!this.byKey.has(charge.idempotencyKey)) this.byKey.set(charge.idempotencyKey, charge);
  }

  get charges(): Charge[] {
    return [...this.byKey.values()];
  }
}
