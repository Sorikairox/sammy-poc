import { type CommissionEntry, CommissionLedger } from "../../application/commission-ledger.port.js";

export class InMemoryCommissionLedger extends CommissionLedger {
  private readonly byOrder = new Map<string, CommissionEntry>();

  async record(entry: CommissionEntry): Promise<void> {
    if (!this.byOrder.has(entry.orderId)) this.byOrder.set(entry.orderId, entry);
  }

  async list(tenantId: string): Promise<CommissionEntry[]> {
    return [...this.byOrder.values()].filter((entry) => entry.tenantId === tenantId);
  }
}
