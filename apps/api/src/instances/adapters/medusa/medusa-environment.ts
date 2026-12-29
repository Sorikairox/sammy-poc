/**
 * What one shop's Medusa is configured with. `scripts/tenant.ts` reads this file
 * as it is, so it imports nothing but Node.
 */
import { createHmac } from "node:crypto";

export interface PlatformSettings {
  databaseUrl: string;
  /** Each shop's own secrets are derived from this one. No Medusa ever gets it. */
  masterSecret: string;
  /** Behind the token the API calls each Medusa with. No Medusa gets this one either. */
  platformSecret: string;
  platformDomain: string;
  apiUrl: string;
  /** Where the shop's owner opens the admin. `{slug}` is replaced. */
  adminUrl?: string;
}

/**
 * Nothing else is passed on: the manager's own environment holds the secrets of
 * all shops.
 */
const INHERITED = /^(PATH|HOME|TMPDIR|LANG|LC_.+|TZ|NODE_OPTIONS|NODE_EXTRA_CA_CERTS|REDIS_URL|FORCE_COLOR)$/;

export function medusaEnvironment(
  { databaseUrl, masterSecret, platformSecret, platformDomain, apiUrl, adminUrl }: PlatformSettings,
  { tenantId, slug, port }: { tenantId: string; slug: string; port: number },
): Record<string, string> {
  /**
   * Medusa trusts any token signed with its JWT secret. With a shared secret, an
   * admin of one tenant would be accepted by every other tenant's instance.
   */
  const secretFor = (purpose: string) =>
    createHmac("sha256", masterSecret).update(`${purpose}:${slug}`).digest("base64url");
  const admin = adminUrl?.replaceAll("{slug}", slug) ?? `http://localhost:${port}`;
  const shopHost = `${slug}.${platformDomain}`;

  const inherited = Object.entries(process.env).filter(
    (entry): entry is [string, string] => INHERITED.test(entry[0]) && entry[1] !== undefined,
  );
  return {
    ...Object.fromEntries(inherited),
    TENANT_SLUG: slug,
    DATABASE_URL: databaseUrl,
    // The tenant's id is the name of its schema.
    DATABASE_SCHEMA: tenantId,
    JWT_SECRET: secretFor("jwt"),
    COOKIE_SECRET: secretFor("cookie"),
    // `platformToken` in shared/medusa/medusa-client.ts derives the same one.
    PLATFORM_TOKEN: createHmac("sha256", platformSecret).update(tenantId).digest("base64url"),
    // The API finds the shop by its subdomain, also when Medusa calls it.
    PLATFORM_API_URL: apiUrl,
    SHOP_HOST: shopHost,
    ADMIN_URL: admin,
    ADMIN_CORS: new URL(admin).origin,
    AUTH_CORS: new URL(admin).origin,
    // Buyers' browsers never talk to Medusa, but it wants a value.
    STORE_CORS: `https://${shopHost}`,
    PORT: String(port),
  };
}

/** What `pnpm tenant` calls the manager with. */
export const managerToken = (masterSecret: string): string =>
  createHmac("sha256", masterSecret).update("manager").digest("base64url");
