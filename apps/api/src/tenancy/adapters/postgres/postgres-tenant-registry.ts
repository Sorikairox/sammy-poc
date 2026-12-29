import { asc, eq } from "drizzle-orm";
import type { Database } from "../../../shared/postgres/database.js";
import { tenants } from "../../../shared/postgres/schema.js";
import { type RegisteredShop, TenantRegistry } from "../../application/tenant-registry.port.js";
import { createTenant, type Tenant } from "../../domain/tenant.js";

export class PostgresTenantRegistry extends TenantRegistry {
  constructor(private readonly database: Database) {
    super();
  }

  async list(): Promise<RegisteredShop[]> {
    const { id, slug, name, commerceUrl, running } = tenants;
    return this.database.select({ id, slug, name, commerceUrl, running }).from(tenants).orderBy(asc(slug));
  }

  async register(tenant: Omit<Tenant, "running">, commerceUrl: string): Promise<void> {
    const { id, running, ...values } = { ...createTenant({ ...tenant, running: false }), commerceUrl };
    await this.database
      .insert(tenants)
      .values({ id, running, ...values })
      .onConflictDoUpdate({ target: tenants.id, set: values });
  }

  async setRunning(tenantId: string, running: boolean): Promise<void> {
    await this.database.update(tenants).set({ running }).where(eq(tenants.id, tenantId));
  }
}
