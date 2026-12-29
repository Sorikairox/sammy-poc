import type { Tenant } from "../domain/tenant.js";

export abstract class TenantDirectory {
  abstract findBySlug(slug: string): Promise<Tenant | null>;
  abstract setNextDayPickup(tenantId: string, enabled: boolean): Promise<void>;
}
