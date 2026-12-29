import { randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import Stripe from "stripe";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { OrderRepository } from "../src/ordering/application/order-repository.port.js";
import { InMemoryPaymentGateway } from "../src/payments/adapters/in-memory/in-memory-payment-gateway.js";
import { StripeAccountStore } from "../src/payments/adapters/stripe/stripe-account-store.js";
import { StripePaymentAccounts } from "../src/payments/adapters/stripe/stripe-payment-accounts.js";
import { StripePaymentGateway } from "../src/payments/adapters/stripe/stripe-payment-gateway.js";
import { PaymentGateway } from "../src/payments/application/payment-gateway.port.js";
import { STRIPE } from "../src/payments/payments.module.js";
import { platformToken } from "../src/shared/medusa/medusa-client.js";
import { Clock } from "../src/shared/clock.port.js";
import type { Database } from "../src/shared/postgres/database.js";
import { demoTenants } from "../src/tenancy/adapters/in-memory/demo-tenants.js";
import { PostgresTenantRegistry } from "../src/tenancy/adapters/postgres/postgres-tenant-registry.js";
import { fakeStripe } from "./fake-stripe.js";
import { embeddedPostgres } from "./postgres.js";

let database: Database;
let closeDatabase: () => Promise<void>;
let stripe: Awaited<ReturnType<typeof fakeStripe>>;
let client: Stripe;
let store: StripeAccountStore;
let accounts: StripePaymentAccounts;

const onboarding = (tenantId: string) => ({
  tenantId,
  shopName: "くも珈琲",
  currency: "JPY",
  ownerEmail: "owner@example.com",
  returnUrl: "http://localhost:9001/app/settings/payments",
});

beforeAll(async () => {
  ({ database, close: closeDatabase } = await embeddedPostgres());
  const registry = new PostgresTenantRegistry(database);
  for (const tenant of demoTenants) {
    await registry.register(tenant, "http://localhost:9001");
    await registry.setRunning(tenant.id, true);
  }
  stripe = await fakeStripe();
  const { hostname, port } = new URL(stripe.url);
  client = new Stripe("sk_test_x", { host: hostname, port, protocol: "http", maxNetworkRetries: 0 });
  store = new StripeAccountStore(database);
  accounts = new StripePaymentAccounts(client, store, "pk_test_x");
});
afterAll(async () => {
  await stripe.close();
  await closeDatabase();
});

describe("StripePaymentAccounts", () => {
  it("opens one account per shop, where Stripe bills the shop for its fees", async () => {
    expect(await accounts.status("tenant_kumo")).toBe("none");
    expect(await accounts.checkoutOptions("tenant_kumo")).toBeNull();

    const url = await accounts.onboard(onboarding("tenant_kumo"));
    expect(await accounts.onboard(onboarding("tenant_kumo"))).toBe(url);
    expect(stripe.accounts.size).toBe(1);
    const [account] = stripe.accounts.values();
    expect(account.defaults.responsibilities).toEqual({ fees_collector: "stripe", losses_collector: "stripe" });

    expect(await accounts.status("tenant_kumo")).toBe("incomplete");
    expect(await accounts.checkoutOptions("tenant_kumo")).toBeNull();
    stripe.approve(account.id);
    expect(await accounts.checkoutOptions("tenant_kumo")).toEqual({
      provider: "stripe",
      publishableKey: "pk_test_x",
      accountId: account.id,
    });
    expect(await store.tenantOf(account.id)).toBe("tenant_kumo");
  });

  it("doesn't take payments for a shop without an account", async () => {
    const gateway = new StripePaymentGateway(client, store);
    await expect(gateway.authorize(payment({ tenantId: "tenant_lumbre" }), "ok")).rejects.toThrow("受け付けていません");
  });
});

const payment = (changes = {}) => ({
  tenantId: "tenant_kumo",
  buyerId: "aki",
  requestId: randomUUID(),
  currency: "JPY",
  amount: 1240,
  platformFee: 39,
  ...changes,
});

/** Both adapters must behave the same. */
describe.each([
  ["in-memory", () => new InMemoryPaymentGateway(), (gateway, id) => (gateway as InMemoryPaymentGateway).authenticate(id)],
  ["Stripe", () => new StripePaymentGateway(client, store), (_, id) => stripe.authenticate(id)],
] satisfies [string, () => PaymentGateway, (gateway: PaymentGateway, id: string) => void][])(
  "PaymentGateway, %s",
  (_, create, authenticate) => {
    it("holds money once per token, then takes it once", async () => {
      const [gateway, wanted] = [create(), payment()];
      const held = await gateway.authorize(wanted, "ok");
      expect(held).toMatchObject({ ...wanted, status: "authorized", clientSecret: null });
      expect((await gateway.authorize(wanted, "ok")).id).toBe(held.id);

      await gateway.capture("tenant_kumo", held.id);
      await gateway.capture("tenant_kumo", held.id);
      await gateway.cancel("tenant_kumo", held.id);
      expect(await gateway.find("tenant_kumo", held.id)).toMatchObject({ status: "captured", platformFee: 39 });
    });

    it("lets the buyer authenticate first", async () => {
      const gateway = create();
      const pending = await gateway.authorize(payment(), "authenticate");
      expect(pending).toMatchObject({ status: "needs-authentication", clientSecret: expect.any(String) });
      await expect(gateway.capture("tenant_kumo", pending.id)).rejects.toThrow();
      authenticate(gateway, pending.id);
      expect(await gateway.find("tenant_kumo", pending.id)).toMatchObject({ status: "authorized", clientSecret: null });
    });

    it("gives held money back, and tells buyers about a declined card", async () => {
      const gateway = create();
      const held = await gateway.authorize(payment(), "ok");
      await gateway.cancel("tenant_kumo", held.id);
      expect(await gateway.find("tenant_kumo", held.id)).toMatchObject({ status: "failed" });
      await expect(gateway.authorize(payment(), "decline")).rejects.toMatchObject({ kind: "invalid" });
    });

    it("refunds a taken payment in full, once", async () => {
      const gateway = create();
      const { id } = await gateway.authorize(payment(), "ok");
      await gateway.capture("tenant_kumo", id);
      expect(await gateway.refundStatus("tenant_kumo", id)).toBe("none");
      await gateway.refund("tenant_kumo", id);
      await gateway.refund("tenant_kumo", id);
      expect(await gateway.refundStatus("tenant_kumo", id)).toBe("done");
    });

    it("refunds held money by letting go of it", async () => {
      const gateway = create();
      const { id } = await gateway.authorize(payment(), "ok");
      await gateway.refund("tenant_kumo", id);
      expect(await gateway.find("tenant_kumo", id)).toMatchObject({ status: "failed" });
      expect(await gateway.refundStatus("tenant_kumo", id)).toBe("done");
    });

    it("keeps payments within their shop", async () => {
      const gateway = create();
      const held = await gateway.authorize(payment(), "ok");
      expect(await gateway.find("tenant_lumbre", held.id)).toBeNull();
      expect(await gateway.find("tenant_kumo", "pi_nobody")).toBeNull();
    });
  },
);

describe("StripePaymentGateway refunds", () => {
  const taken = async () => {
    const gateway = new StripePaymentGateway(client, store);
    const { id } = await gateway.authorize(payment(), "ok");
    await gateway.capture("tenant_kumo", id);
    return { gateway, id, refunds: () => stripe.refunds.filter(({ payment_intent }) => payment_intent === id) };
  };

  it("keeps our commission", async () => {
    const { gateway, id, refunds } = await taken();
    await gateway.refund("tenant_kumo", id);
    expect(refunds()).toEqual([expect.objectContaining({ amount: 1240, status: "succeeded" })]);
    expect(refunds()[0]).not.toHaveProperty("refund_application_fee");
  });

  it("gives back only what the shop hasn't refunded itself", async () => {
    const { gateway, id, refunds } = await taken();
    const stripeAccount = (await store.accountOf("tenant_kumo"))!;
    await client.refunds.create({ payment_intent: id, amount: 240 }, { stripeAccount });
    expect(await gateway.refundStatus("tenant_kumo", id)).toBe("none");
    await gateway.refund("tenant_kumo", id);
    expect(refunds().map(({ amount }) => amount)).toEqual([240, 1000]);
    expect(await gateway.refundStatus("tenant_kumo", id)).toBe("done");
  });

  it("waits for the shop's balance, and notices when Stripe gives up", async () => {
    const { gateway, id, refunds } = await taken();
    stripe.balance.short = true;
    await gateway.refund("tenant_kumo", id);
    stripe.balance.short = false;
    expect(await gateway.refundStatus("tenant_kumo", id)).toBe("pending");
    refunds()[0].status = "failed";
    expect(await gateway.refundStatus("tenant_kumo", id)).toBe("none");
  });

  it("refuses another shop's payment", async () => {
    const { gateway, id, refunds } = await taken();
    await expect(gateway.refund("tenant_lumbre", id)).rejects.toThrow();
    expect(refunds()).toEqual([]);
  });
});

describe("Orders paid with Stripe (e2e)", () => {
  const HOST = "kumo.localhost";
  const WEBHOOK_SECRET = "whsec_test";
  let app: NestExpressApplication;
  let cookie: string;
  let now: Date;
  beforeEach(() => {
    now = new Date("2026-06-10T01:00:00Z");
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(STRIPE)
      .useValue({ client, accounts: store, publishableKey: "pk_test_x", webhookSecret: WEBHOOK_SECRET })
      .overrideProvider(Clock)
      .useValue({ now: () => now })
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ rawBody: true });
    configureApp(app);
    await app.init();
    const signedUp = await post("/auth/sign-up", { name: "Aki", email: "aki@example.com", password: "correct horse" });
    cookie = signedUp.get("set-cookie")?.[0].split(";")[0] ?? "";
  });
  afterAll(() => app.close());

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(`/api${path}`).set("host", HOST).set("cookie", cookie ?? "").send(body);
  const order = (payment: object, requestId: string = randomUUID()) => ({
    requestId,
    pickupAt: "2026-06-10T01:15:00.000Z",
    lines: [{ itemId: "flat-white", quantity: 2 }],
    payment,
  });
  const latest = () => [...stripe.intents.values()].at(-1)!;

  /** What Stripe sends when it holds money. */
  const webhook = (paymentId: string, secret = WEBHOOK_SECRET, type = "payment_intent.amount_capturable_updated") => {
    const payload = JSON.stringify({
      object: "event",
      type,
      account: stripe.intents.get(paymentId)?.account,
      created: new Date("2026-06-10T01:00:00Z").getTime() / 1000,
      data: { object: { id: paymentId } },
    });
    return request(app.getHttpServer())
      .post("/api/stripe/webhook")
      .set("content-type", "application/json")
      .set("stripe-signature", client.webhooks.generateTestHeaderString({ payload, secret }))
      .send(payload);
  };

  it("pays the shop's account, and takes our fee from the same payment", async () => {
    const { body } = await post("/orders", order({ token: "ok" })).expect(201);
    expect(body.order).toMatchObject({ status: "placed", total: 1240 });
    expect(latest()).toMatchObject({
      account: await store.accountOf("tenant_kumo"),
      amount: 1240,
      currency: "jpy",
      application_fee_amount: 39,
      status: "succeeded",
    });
  });

  it("stores the order only once the buyer has authenticated", async () => {
    const requestId = randomUUID();
    const first = await post("/orders", order({ token: "authenticate" }, requestId)).expect(201);
    const { paymentId, clientSecret } = first.body.authenticate;
    expect(clientSecret).toBeTruthy();
    const orders = app.get(OrderRepository);
    expect(await orders.list("tenant_kumo", latest().metadata.buyerId)).not.toContainEqual(
      expect.objectContaining({ requestId }),
    );

    stripe.authenticate(paymentId);
    // Someone else's payment, or one for another order, is no use.
    await post("/orders", order({ id: paymentId })).expect(422);
    const second = await post("/orders", order({ id: paymentId }, requestId)).expect(201);
    expect(second.body.order.status).toBe("placed");
    expect(stripe.intents.get(paymentId)?.status).toBe("succeeded");
  });

  it("stores nothing when the card is declined, and accepts another card", async () => {
    const requestId = randomUUID();
    const declined = await post("/orders", order({ token: "decline" }, requestId)).expect(422);
    expect(declined.body.message).toContain("カード");
    await post("/orders", order({ token: "ok" }, requestId)).expect(201);
  });

  it("takes the money later when it stopped right after storing the order", async () => {
    vi.spyOn(app.get(PaymentGateway), "capture").mockRejectedValueOnce(new Error("Connection lost"));
    await post("/orders", order({ token: "ok" })).expect(500);
    const { id } = latest();
    expect(latest().status).toBe("requires_capture");
    await webhook(id).expect(204);
    expect(latest().status).toBe("succeeded");
    await webhook(id).expect(204);
  });

  it("tells the shop later that an order is paid, when that failed at first", async () => {
    const orders = app.get(OrderRepository);
    vi.spyOn(orders, "markPaid").mockRejectedValueOnce(new Error("Medusa is down"));
    const placed = order({ token: "ok" });
    await post("/orders", placed).expect(500);
    const { id, status, metadata } = latest();
    const stored = () => orders.findByRequest("tenant_kumo", metadata.buyerId, placed.requestId);
    expect(status).toBe("succeeded");
    expect(await stored()).toMatchObject({ isPaid: false });
    await webhook(id, WEBHOOK_SECRET, "payment_intent.succeeded").expect(204);
    expect(await stored()).toMatchObject({ isPaid: true });
  });

  it("leaves the shop's other payments alone", async () => {
    const stripeAccount = (await store.accountOf("tenant_kumo"))!;
    const own = await client.paymentIntents.create(
      { amount: 500, currency: "jpy", capture_method: "manual", confirmation_token: "ok" },
      { stripeAccount },
    );
    now = new Date("2026-06-10T02:00:00Z");
    await webhook(own.id).expect(204);
    expect(stripe.intents.get(own.id)?.status).toBe("requires_capture");
  });

  it("gives the money back when the buyer never came back to finish", async () => {
    const held = await app.get(PaymentGateway).authorize(payment(), "ok");
    await webhook(held.id).expect(503);
    now = new Date("2026-06-10T01:11:00Z");
    await webhook(held.id).expect(204);
    expect(stripe.intents.get(held.id)?.status).toBe("canceled");
  });

  it("refunds for the shop's own Medusa only", async () => {
    await post("/orders", order({ token: "ok" })).expect(201);
    const path = `/api/shop-instance/payments/${latest().id}/refund`;
    const refund = (token: string) =>
      request(app.getHttpServer()).post(path).set("host", HOST).set("authorization", `Bearer ${token}`);
    process.env.COMMERCE_PLATFORM_SECRET = "a secret for tests";
    try {
      await request(app.getHttpServer()).post(path).set("host", HOST).set("cookie", cookie).expect(401);
      await refund(platformToken("a secret for tests", "tenant_lumbre")).expect(401);
      const { body } = await refund(platformToken("a secret for tests", "tenant_kumo")).expect(200);
      expect(body).toEqual({ status: "done" });
    } finally {
      delete process.env.COMMERCE_PLATFORM_SECRET;
    }
  });

  it("doesn't take the money for an order cancelled in the meantime", async () => {
    vi.spyOn(app.get(PaymentGateway), "capture").mockRejectedValueOnce(new Error("Connection lost"));
    const placed = order({ token: "ok" });
    await post("/orders", placed).expect(500);
    const { id, metadata } = latest();
    const orders = app.get(OrderRepository);
    const stored = await orders.findByRequest("tenant_kumo", metadata.buyerId, placed.requestId);
    stored!.status = "cancelled";
    await webhook(id).expect(204);
    expect(stripe.intents.get(id)?.status).toBe("canceled");
    const again = await post("/orders", placed).expect(201);
    expect(again.body.order.status).toBe("cancelled");
  });

  it("only listens to Stripe", async () => {
    await webhook("pi_1", "whsec_someone_else").expect(400);
  });
});
