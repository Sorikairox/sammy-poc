import { eq } from "drizzle-orm";
import type { Database } from "../../../shared/postgres/database.js";
import { commissionEntries } from "../../../shared/postgres/schema.js";
import { type CommissionEntry, CommissionLedger } from "../../application/commission-ledger.port.js";

export class PostgresCommissionLedger extends CommissionLedger {
  constructor(private readonly database: Database) {
    super();
  }

  async record(entry: CommissionEntry): Promise<void> {
    await this.database.insert(commissionEntries).values(entry).onConflictDoNothing();
  }

  async list(tenantId: string): Promise<CommissionEntry[]> {
    return this.database
      .select()
      .from(commissionEntries)
      .where(eq(commissionEntries.tenantId, tenantId))
      .orderBy(commissionEntries.recordedAt);
  }
}
