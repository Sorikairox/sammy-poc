import { asc, eq } from "drizzle-orm";
import type { Database } from "../../../shared/postgres/database.js";
import { tenants } from "../../../shared/postgres/schema.js";
import { type RegisteredShop, TenantRegistry } from "../../application/tenant-registry.port.js";
import { createTenant, type TenantProfile } from "../../domain/tenant.js";

export class PostgresTenantRegistry extends TenantRegistry {
  constructor(private readonly database: Database) {
    super();
  }

  async list(): Promise<RegisteredShop[]> {
    const { id, slug, name, commerceUrl, running } = tenants;
    return this.database.select({ id, slug, name, commerceUrl, running }).from(tenants).orderBy(asc(slug));
  }

  async register(tenant: TenantProfile, commerceUrl: string): Promise<void> {
    const row = { ...createTenant(tenant), commerceUrl, running: false, nextDayPickup: true };
    const { id: _, running: __, nextDayPickup: ___, ...profile } = row;
    await this.database
      .insert(tenants)
      .values(row)
      .onConflictDoUpdate({ target: tenants.id, set: profile });
  }

  async setRunning(tenantId: string, running: boolean): Promise<void> {
    await this.database.update(tenants).set({ running }).where(eq(tenants.id, tenantId));
  }
}
