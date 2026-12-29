import type { TenantProfile } from "../domain/tenant.js";

export interface RegisteredShop {
  id: string;
  slug: string;
  name: string;
  /** Where the API reaches this shop's Medusa. */
  commerceUrl: string;
  running: boolean;
}

/** For managing shops. What serves buyers only needs `TenantDirectory`. */
export abstract class TenantRegistry {
  abstract list(): Promise<RegisteredShop[]>;
  /** Registering a shop again updates it, except for whether it is running and what its owner chose. A new one isn't running. */
  abstract register(tenant: TenantProfile, commerceUrl: string): Promise<void>;
  /** Buyers can only order from a running shop. */
  abstract setRunning(tenantId: string, running: boolean): Promise<void>;
}
