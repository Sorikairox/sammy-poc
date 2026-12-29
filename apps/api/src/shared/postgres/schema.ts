import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgSchema, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { OpeningWeek } from "../../tenancy/domain/tenant.js";
import type { Theme } from "../../tenancy/domain/theme.js";

/**
 * What belongs to the platform rather than to one shop. A shop's own data, its
 * menu and orders, lives in its Medusa's schema (`tenant_<slug>`).
 *
 * After a change: `pnpm --filter @sammy/api db:generate --name <what-changed>`.
 */
export const platform = pgSchema("platform");

const instant = (name: string) => timestamp(name, { withTimezone: true });
const money = (name: string) => bigint(name, { mode: "number" }).notNull();

export const tenants = platform.table("tenant", {
  id: text().primaryKey(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  tagline: text().notNull(),
  currency: text().notNull(),
  timeZone: text("time_zone").notNull(),
  pickupAddress: text("pickup_address").notNull(),
  openingWeek: jsonb("opening_week").$type<OpeningWeek>().notNull(),
  preparationMinutes: integer("preparation_minutes").notNull(),
  theme: jsonb().$type<Theme>().notNull(),
  /** Where the API reaches this shop's Medusa. */
  commerceUrl: text("commerce_url").notNull(),
  /** Whether it should be running, which is what opens the shop to buyers. */
  running: boolean().notNull().default(true),
  nextDayPickup: boolean("next_day_pickup").notNull().default(true),
});

/** The merchant account a shop is paid on. */
export const paymentAccounts = platform.table("payment_account", {
  tenantId: text("tenant_id")
    .primaryKey()
    .references(() => tenants.id),
  stripeAccountId: text("stripe_account_id").notNull().unique(),
});

/** One account for every shop, hence no tenant. */
export const buyers = platform.table("buyer", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  passwordHash: text("password_hash").notNull(),
});

export const sessions = platform.table(
  "session",
  {
    id: text().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => buyers.id, { onDelete: "cascade" }),
    createdAt: instant("created_at").notNull(),
    expiresAt: instant("expires_at").notNull(),
    lastActiveAt: instant("last_active_at").notNull(),
    mfa: jsonb(),
    metadata: jsonb().$type<Record<string, unknown>>(),
  },
  (session) => [index().on(session.userId), index().on(session.expiresAt)],
);

export const commissionEntries = platform.table(
  "commission_entry",
  {
    tenantId: text("tenant_id")
      .notNull()
      .references(() => tenants.id),
    orderId: text("order_id").notNull(),
    currency: text().notNull(),
    revenue: money("revenue"),
    tax: money("tax"),
    cost: money("cost"),
    profit: money("profit"),
    /** Entries from before we deducted it have none. */
    cardFee: money("card_fee").default(0),
    amount: money("amount"),
    recordedAt: instant("recorded_at").notNull(),
  },
  (entry) => [
    primaryKey({ columns: [entry.tenantId, entry.orderId] }),
    check("commission_entry_amount_not_negative", sql`${entry.amount} >= 0`),
  ],
);
