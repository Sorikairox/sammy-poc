import { slugFromHost, type Tenant } from "../domain/tenant.js";
import type { TenantDirectory } from "./tenant-directory.port.js";

export class ResolveTenant {
  constructor(
    private readonly tenants: TenantDirectory,
    private readonly platformDomain: string,
  ) {}

  async fromHost(host: string): Promise<Tenant | null> {
    const slug = slugFromHost(host, this.platformDomain);
    return slug ? this.tenants.findBySlug(slug) : null;
  }
}
