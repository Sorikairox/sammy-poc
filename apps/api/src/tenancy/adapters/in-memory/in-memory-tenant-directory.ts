import { TenantDirectory } from "../../application/tenant-directory.port.js";
import type { Tenant } from "../../domain/tenant.js";

export class InMemoryTenantDirectory extends TenantDirectory {
  private readonly bySlug: Map<string, Tenant>;

  constructor(tenants: Tenant[]) {
    super();
    this.bySlug = new Map(tenants.map((tenant) => [tenant.slug, tenant]));
  }

  async findBySlug(slug: string): Promise<Tenant | null> {
    return this.bySlug.get(slug) ?? null;
  }

  async setNextDayPickup(tenantId: string, enabled: boolean): Promise<void> {
    for (const [slug, tenant] of this.bySlug) {
      if (tenant.id === tenantId) this.bySlug.set(slug, { ...tenant, nextDayPickup: enabled });
    }
  }
}
