export interface Charge {
  tenantId: string;
  currency: string;
  /** What the buyer pays, in minor units. */
  amount: number;
  /** The part of `amount` the platform keeps; the shop receives the rest. */
  platformFee: number;
  /** Charging twice with the same key must take the money once. */
  idempotencyKey: string;
}

export abstract class PaymentGateway {
  abstract charge(charge: Charge): Promise<void>;
}
