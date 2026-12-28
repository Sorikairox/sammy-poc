import { eq } from "drizzle-orm";
import type { Database } from "../../../shared/postgres/database.js";
import { paymentAccounts } from "../../../shared/postgres/schema.js";

/** Which connected account belongs to which shop. */
export class StripeAccountStore {
  constructor(private readonly database: Database) {}

  async accountOf(tenantId: string): Promise<string | null> {
    const [row] = await this.database.select().from(paymentAccounts).where(eq(paymentAccounts.tenantId, tenantId));
    return row?.stripeAccountId ?? null;
  }

  async tenantOf(stripeAccountId: string): Promise<string | null> {
    const [row] = await this.database
      .select()
      .from(paymentAccounts)
      .where(eq(paymentAccounts.stripeAccountId, stripeAccountId));
    return row?.tenantId ?? null;
  }

  async save(tenantId: string, stripeAccountId: string): Promise<void> {
    await this.database.insert(paymentAccounts).values({ tenantId, stripeAccountId }).onConflictDoNothing();
  }
}
