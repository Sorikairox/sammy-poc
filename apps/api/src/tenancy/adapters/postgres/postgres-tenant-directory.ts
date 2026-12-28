import { eq } from "drizzle-orm";
import type { Database } from "../../../shared/postgres/database.js";
import { tenants } from "../../../shared/postgres/schema.js";
import { TenantDirectory } from "../../application/tenant-directory.port.js";
import { createTenant, type Tenant } from "../../domain/tenant.js";

export class PostgresTenantDirectory extends TenantDirectory {
  constructor(private readonly database: Database) {
    super();
  }

  async findBySlug(slug: string): Promise<Tenant | null> {
    const [row] = await this.database.select().from(tenants).where(eq(tenants.slug, slug));
    if (!row) return null;
    const { commerceUrl: _, ...tenant } = row;
    return createTenant(tenant);
  }

  async commerceUrlOf(tenantId: string): Promise<string | null> {
    const [row] = await this.database
      .select({ url: tenants.commerceUrl })
      .from(tenants)
      .where(eq(tenants.id, tenantId));
    return row?.url ?? null;
  }

  /** For provisioning. Registering a shop again updates it. */
  async register(tenant: Tenant, commerceUrl: string): Promise<void> {
    const { id, ...values } = { ...createTenant(tenant), commerceUrl };
    await this.database
      .insert(tenants)
      .values({ id, ...values })
      .onConflictDoUpdate({ target: tenants.id, set: values });
  }
}
