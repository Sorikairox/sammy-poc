import { type RegisteredShop, TenantRegistry } from "../../application/tenant-registry.port.js";
import { createTenant, type Tenant } from "../../domain/tenant.js";

export class InMemoryTenantRegistry extends TenantRegistry {
  private readonly shops = new Map<string, RegisteredShop>();

  async list(): Promise<RegisteredShop[]> {
    return [...this.shops.values()].toSorted((a, b) => (a.slug < b.slug ? -1 : 1)).map((shop) => ({ ...shop }));
  }

  async register(tenant: Omit<Tenant, "running">, commerceUrl: string): Promise<void> {
    const running = this.shops.get(tenant.id)?.running ?? false;
    const { id, slug, name } = createTenant({ ...tenant, running });
    this.shops.set(id, { id, slug, name, commerceUrl, running });
  }

  async setRunning(tenantId: string, running: boolean): Promise<void> {
    const shop = this.shops.get(tenantId);
    if (shop) shop.running = running;
  }
}
