import { randomUUID } from "node:crypto";
import { authenticationStoreContract } from "@nestjs/authentication/testing";
import type { CommissionLedger } from "../src/commission/application/commission-ledger.port.js";
import { InMemoryCommissionLedger } from "../src/commission/adapters/in-memory/in-memory-commission-ledger.js";
import { PostgresCommissionLedger } from "../src/commission/adapters/postgres/postgres-commission-ledger.js";
import type { BuyerRepository } from "../src/identity/application/buyer-repository.port.js";
import { InMemoryBuyerRepository } from "../src/identity/adapters/in-memory/in-memory-buyer-repository.js";
import { PostgresBuyerRepository } from "../src/identity/adapters/postgres/postgres-buyer-repository.js";
import { PostgresSessionStore } from "../src/identity/adapters/postgres/postgres-session-store.js";
import type { Database } from "../src/shared/postgres/database.js";
import { buyers } from "../src/shared/postgres/schema.js";
import { demoTenants } from "../src/tenancy/adapters/in-memory/demo-tenants.js";
import type { TenantDirectory } from "../src/tenancy/application/tenant-directory.port.js";
import type { TenantRegistry } from "../src/tenancy/application/tenant-registry.port.js";
import { InMemoryTenantRegistry } from "../src/tenancy/adapters/in-memory/in-memory-tenant-registry.js";
import { InMemoryTenantDirectory } from "../src/tenancy/adapters/in-memory/in-memory-tenant-directory.js";
import { PostgresTenantDirectory } from "../src/tenancy/adapters/postgres/postgres-tenant-directory.js";
import { PostgresTenantRegistry } from "../src/tenancy/adapters/postgres/postgres-tenant-registry.js";
import { embeddedPostgres } from "./postgres.js";

let database: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ database, close } = await embeddedPostgres());
  const registry = new PostgresTenantRegistry(database);
  for (const tenant of demoTenants) {
    await registry.register(tenant, "http://localhost:9001");
    await registry.setRunning(tenant.id, true);
  }
});
afterAll(() => close());

/** Both adapters of a port must behave the same. */
const adapters = <T>(inMemory: () => T, postgres: () => T): [string, () => T][] => [
  ["in-memory", inMemory],
  ["PostgreSQL", postgres],
];

describe.each(
  adapters<TenantDirectory>(
    () => new InMemoryTenantDirectory(demoTenants),
    () => new PostgresTenantDirectory(database),
  ),
)("TenantDirectory, %s", (_, create) => {
  it("finds a shop by its slug, and only that", async () => {
    expect(await create().findBySlug("kumo")).toEqual(demoTenants[0]);
    expect(await create().findBySlug("nobody")).toBeNull();
  });

  it("keeps the owner's choice about the next day, per shop", async () => {
    const directory = create();
    const choices = async () =>
      [await directory.findBySlug("kumo"), await directory.findBySlug("lumbre")].map((shop) => shop?.nextDayPickup);
    await directory.setNextDayPickup("tenant_kumo", false);
    expect(await choices()).toEqual([false, true]);
    // Applying the profile again must not undo it.
    await new PostgresTenantRegistry(database).register(demoTenants[0], "http://localhost:9001");
    expect(await choices()).toEqual([false, true]);
    await directory.setNextDayPickup("tenant_kumo", true);
    expect(await choices()).toEqual([true, true]);
  });
});

describe.each(
  adapters<TenantRegistry>(
    () => new InMemoryTenantRegistry(),
    () => new PostgresTenantRegistry(database),
  ),
)("TenantRegistry, %s", (_, create) => {
  it("keeps a new shop closed, and an updated one as it was", async () => {
    const registry = create();
    const slug = `shop-${randomUUID().slice(0, 8)}`;
    const tenant = { ...demoTenants[0], id: `tenant_${slug}`, slug };
    const find = async () => (await registry.list()).find((shop) => shop.slug === slug);

    await registry.register(tenant, "http://localhost:9005");
    expect(await find()).toEqual({
      id: tenant.id,
      slug,
      name: tenant.name,
      commerceUrl: "http://localhost:9005",
      running: false,
    });
    await registry.setRunning(tenant.id, true);
    await registry.register({ ...tenant, name: "New name" }, "http://localhost:9006");
    expect(await find()).toMatchObject({ name: "New name", commerceUrl: "http://localhost:9006", running: true });
    await registry.setRunning(tenant.id, false);
    expect((await find())?.running).toBe(false);
  });
});

describe.each(
  adapters<BuyerRepository>(
    () => new InMemoryBuyerRepository(),
    () => new PostgresBuyerRepository(database),
  ),
)("BuyerRepository, %s", (_, create) => {
  const buyer = (email = `${randomUUID()}@example.com`) => ({ id: randomUUID(), name: "Aki", email });

  it("stores a buyer", async () => {
    const [repository, aki] = [create(), buyer()];
    expect(await repository.create(aki, "hash")).toBe(true);
    expect(await repository.findById(aki.id)).toEqual(aki);
    expect(await repository.findCredentials(aki.email)).toEqual({ buyer: aki, passwordHash: "hash" });
    expect(await repository.findById("x")).toBeNull();
    expect(await repository.findCredentials("x")).toBeNull();
  });

  it("gives an email to one of two simultaneous sign-ups", async () => {
    const [repository, { email }] = [create(), buyer()];
    const results = await Promise.all([repository.create(buyer(email), "a"), repository.create(buyer(email), "b")]);
    expect(results.toSorted()).toEqual([false, true]);
  });
});

describe.each(
  adapters<CommissionLedger>(
    () => new InMemoryCommissionLedger(),
    () => new PostgresCommissionLedger(database),
  ),
)("CommissionLedger, %s", (_, create) => {
  it("keeps the first entry of an order, per shop", async () => {
    const ledger = create();
    const entry = {
      tenantId: "tenant_kumo",
      orderId: randomUUID(),
      currency: "JPY",
      revenue: 1240,
      tax: 92,
      cost: 1500,
      profit: -352,
      cardFee: 45,
      amount: 0,
      recordedAt: new Date("2026-06-10T01:00:00Z"),
    };
    await ledger.record(entry);
    await ledger.record({ ...entry, amount: 99 });
    expect(await ledger.list("tenant_kumo")).toEqual([entry]);
    expect(await ledger.list("tenant_lumbre")).toEqual([]);
  });
});

describe("SessionStore, PostgreSQL", () => {
  // The contract makes up its own user ids; ours must exist.
  const create = () => {
    const store = new PostgresSessionStore(database);
    const { createSession } = store;
    store.createSession = async (record) => {
      const { userId: id } = record;
      await database.insert(buyers).values({ id, name: id, email: id, passwordHash: "" }).onConflictDoNothing();
      return createSession.call(store, record);
    };
    return { sessions: store };
  };
  const cases = authenticationStoreContract(create, { contracts: ["sessions"], concurrent: true });
  it.each(cases.map(({ name, run }) => [name, run] as const))("%s", (_, run) => run());
});
