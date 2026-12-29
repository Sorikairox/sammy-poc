import { assertValidTheme, type Theme } from "./theme.js";

/** Local times, "HH:mm". A shop closes on the day it opened. */
export interface OpeningHours {
  opens: string;
  closes: string;
}

/** Sunday first, as in `Date.getDay()`. `null` is a day off. */
export type OpeningWeek = readonly [
  OpeningHours | null,
  OpeningHours | null,
  OpeningHours | null,
  OpeningHours | null,
  OpeningHours | null,
  OpeningHours | null,
  OpeningHours | null,
];

export interface Tenant {
  id: string;
  /** The shop's subdomain. */
  slug: string;
  name: string;
  tagline: string;
  currency: string;
  timeZone: string;
  pickupAddress: string;
  openingWeek: OpeningWeek;
  /** Shortest time between ordering and picking up. */
  preparationMinutes: number;
  theme: Theme;
  /** A stopped shop has no menu and takes no orders. */
  running: boolean;
  /** Whether buyers can still order after the day's last pickup time, for the next open day. The owner's choice. */
  nextDayPickup: boolean;
}

/** What `tenants/<slug>.json` says. The rest changes while the shop is in use. */
export type TenantProfile = Omit<Tenant, "running" | "nextDayPickup">;

export function createTenant<T extends TenantProfile>(tenant: T): T {
  assertValidTheme(tenant.theme);
  return tenant;
}

/** Also the name of the PostgreSQL schema where the shop's Medusa keeps its data. */
export const tenantIdOf = (slug: string): string => `tenant_${slug.replaceAll("-", "_")}`;

/** "kumo.sammy.app:443" on "sammy.app" is "kumo". Anything else is no shop at all. */
export function slugFromHost(host: string, platformDomain: string): string | null {
  const hostname = host.toLowerCase().replace(/:\d+$/, "");
  const suffix = `.${platformDomain.toLowerCase()}`;
  if (!hostname.endsWith(suffix)) return null;
  const slug = hostname.slice(0, -suffix.length);
  return /^[a-z][a-z0-9-]*$/.test(slug) ? slug : null;
}
