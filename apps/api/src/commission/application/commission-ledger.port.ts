import type { Commission } from "../domain/commission.js";

export interface CommissionEntry extends Commission {
  tenantId: string;
  orderId: string;
  currency: string;
  recordedAt: Date;
}

export abstract class CommissionLedger {
  /** Keeps the first entry for an order: recording it again changes nothing. */
  abstract record(entry: CommissionEntry): Promise<void>;
  abstract list(tenantId: string): Promise<CommissionEntry[]>;
}
