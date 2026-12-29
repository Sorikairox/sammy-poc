import { randomUUID } from "node:crypto";
import { PasswordHasher } from "@nestjs/authentication";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { demoMenus } from "../src/catalog/adapters/in-memory/demo-menus.js";
import { CommissionLedger } from "../src/commission/application/commission-ledger.port.js";
import type { InMemoryPaymentGateway } from "../src/payments/adapters/in-memory/in-memory-payment-gateway.js";
import { PaymentGateway } from "../src/payments/application/payment-gateway.port.js";
import { Clock } from "../src/shared/clock.port.js";
import { platformToken } from "../src/shared/medusa/medusa-client.js";
import { demoTenants } from "../src/tenancy/adapters/in-memory/demo-tenants.js";

const KUMO = "kumo.localhost";
const LUMBRE = "lumbre.localhost";
/** Wednesday, 10:00 in Tokyo. */
const NOW = new Date("2026-06-10T01:00:00Z");

describe("Shops (e2e)", () => {
  let app: NestExpressApplication;
  let now = NOW;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(Clock)
      .useValue({ now: () => now })
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  const get = (host: string, path: string, cookie = "") =>
    request(app.getHttpServer()).get(`/api${path}`).set("host", host).set("cookie", cookie);
  const post = (host: string, path: string, body: object, cookie = "") =>
    request(app.getHttpServer()).post(`/api${path}`).set("host", host).set("cookie", cookie).send(body);

  const signUp = async (host = KUMO) => {
    const email = `${randomUUID()}@example.com`;
    const response = await post(host, "/auth/sign-up", { name: "Aki", email, password: "correct horse" }).expect(201);
    return { email, cookie: response.get("set-cookie")?.[0].split(";")[0] ?? "" };
  };

  const order = async (host: string, itemId: string) => {
    const { body } = await get(host, "/pickup-slots").expect(200);
    return { requestId: randomUUID(), pickupAt: body.slots[0], lines: [{ itemId, quantity: 2 }], payment: { token: "ok" } };
  };

  it("serves each subdomain its own shop, theme and menu", async () => {
    const kumo = await get(KUMO, "/shop").expect(200);
    const lumbre = await get(LUMBRE, "/shop").expect(200);
    expect(kumo.body).toMatchObject({ name: "くも珈琲", currency: "JPY" });
    expect(lumbre.body).toMatchObject({ name: "タケリア ルンブレ", currency: "JPY" });
    expect(kumo.body.theme).not.toEqual(lumbre.body.theme);

    const menu = await get(LUMBRE, "/menu").expect(200);
    expect(menu.body.items.map((item: { id: string }) => item.id)).not.toContain("flat-white");
  });

  it("shows sold-out items as such, without the stock", async () => {
    const [item] = demoMenus.tenant_kumo;
    const { stock } = item;
    const { cookie } = await signUp();
    item.stock = 0;
    try {
      const { body } = await get(KUMO, "/menu").expect(200);
      expect(body.items[0]).toEqual({
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        price: item.price,
        soldOut: true,
      });
      expect(body.items[1].soldOut).toBe(false);
      const refused = await post(KUMO, "/orders", await order(KUMO, item.id), cookie).expect(422);
      expect(refused.body.message).toContain("売り切れました");
    } finally {
      item.stock = stock;
    }
  });

  it("answers 404 for a subdomain without a shop", async () => {
    await get("nobody.localhost", "/shop").expect(404);
    await get("localhost", "/menu").expect(404);
  });

  it("says so when a shop is stopped", async () => {
    const [kumo] = demoTenants;
    kumo.running = false;
    try {
      const { body } = await get(KUMO, "/shop").expect(503);
      expect(body).toMatchObject({ error: "closed", message: expect.stringContaining("休止") });
      await get(KUMO, "/menu").expect(503);
      await get(LUMBRE, "/shop").expect(200);
    } finally {
      kumo.running = true;
    }
  });

  it("lets only the shop's own Medusa turn off orders for the next day", async () => {
    process.env.COMMERCE_PLATFORM_SECRET = "a secret for tests";
    const set = (tenantId: string, body: object) =>
      post(KUMO, "/shop-instance/pickup-settings", body).set(
        "authorization",
        `Bearer ${platformToken("a secret for tests", tenantId)}`,
      );
    const slots = async (host: string) => (await get(host, "/pickup-slots").expect(200)).body.slots.length;
    // 23:00 in Tokyo.
    now = new Date("2026-06-10T14:00:00Z");
    try {
      const { cookie } = await signUp();
      const tomorrow = await order(KUMO, "flat-white");
      await post(KUMO, "/shop-instance/pickup-settings", { nextDayPickup: false }, cookie).expect(401);
      await set("tenant_lumbre", { nextDayPickup: false }).expect(401);
      await set("tenant_kumo", { nextDayPickup: "no" }).expect(400);
      expect(await slots(KUMO)).toBeGreaterThan(0);

      await set("tenant_kumo", { nextDayPickup: false }).expect(200);
      expect(await slots(KUMO)).toBe(0);
      expect(await slots(LUMBRE)).toBeGreaterThan(0);
      await post(KUMO, "/orders", tomorrow, cookie).expect(422);

      await set("tenant_kumo", { nextDayPickup: true }).expect(200);
      await post(KUMO, "/orders", tomorrow, cookie).expect(201);
    } finally {
      now = NOW;
      delete process.env.COMMERCE_PLATFORM_SECRET;
    }
  });

  it("uses one buyer account in every shop", async () => {
    const { email, cookie } = await signUp(KUMO);
    await get(LUMBRE, "/auth/me", cookie).expect(200);
    await post(LUMBRE, "/auth/sign-in", { email: email.toUpperCase(), password: "correct horse" }).expect(200);
    await post(LUMBRE, "/auth/sign-up", { name: "Aki", email, password: "correct horse" }).expect(409);
  });

  it("answers a wrong password and an unknown email alike", async () => {
    const { email } = await signUp();
    const wrong = await post(KUMO, "/auth/sign-in", { email, password: "nope" }).expect(401);
    const unknown = await post(KUMO, "/auth/sign-in", { email: "no@example.com", password: "nope" }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it("ends the session on sign-out", async () => {
    const { cookie } = await signUp();
    await post(KUMO, "/auth/sign-out", {}, cookie).expect(204);
    await get(KUMO, "/auth/me", cookie).expect(401);
  });

  it("charges the menu price and takes 5% of the margin after tax and card fee", async () => {
    const { cookie } = await signUp();
    const placed = await post(KUMO, "/orders", await order(KUMO, "flat-white"), cookie).expect(201);
    expect(placed.body.order).toMatchObject({ status: "placed", currency: "JPY", total: 1240 });

    // 1240 holds 92 of tax at 8%. 1148 - 2 x 160 = 828 margin.
    // Minus 44.64 of card fee at 3.6%: 5% of 783.36.
    const entries = await app.get(CommissionLedger).list("tenant_kumo");
    expect(entries.find((entry) => entry.orderId === placed.body.order.id)).toMatchObject({ tax: 92, profit: 828, cardFee: 45, amount: 39 });
    expect(app.get<InMemoryPaymentGateway>(PaymentGateway).payments.at(-1)).toMatchObject({
      status: "captured",
      amount: 1240,
      platformFee: 39,
    });
  });

  it("never shows buyers a cost, profit or commission", async () => {
    const { cookie } = await signUp();
    const menu = await get(KUMO, "/menu").expect(200);
    const placed = await post(KUMO, "/orders", await order(KUMO, "flat-white"), cookie).expect(201);
    expect(JSON.stringify([menu.body, placed.body])).not.toMatch(/"\w*(cost|profit|commission|fee)\w*":/i);
  });

  it("places and charges a repeated request once, even when sent at the same time", async () => {
    const { cookie } = await signUp();
    const body = await order(KUMO, "cold-brew");
    const gateway = app.get<InMemoryPaymentGateway>(PaymentGateway);
    const before = gateway.payments.length;

    const [first, second] = await Promise.all([
      post(KUMO, "/orders", body, cookie).expect(201),
      post(KUMO, "/orders", body, cookie).expect(201),
    ]);
    expect(second.body.order.id).toBe(first.body.order.id);
    expect(gateway.payments).toHaveLength(before + 1);
    expect((await get(KUMO, "/orders", cookie).expect(200)).body).toHaveLength(1);
  });

  it("keeps orders within their shop and with their buyer", async () => {
    const [aki, ren] = [await signUp(), await signUp()];
    const { body } = await post(KUMO, "/orders", await order(KUMO, "cold-brew"), aki.cookie).expect(201);

    await get(KUMO, `/orders/${body.order.id}`, aki.cookie).expect(200);
    await get(LUMBRE, `/orders/${body.order.id}`, aki.cookie).expect(404);
    await get(KUMO, `/orders/${body.order.id}`, ren.cookie).expect(404);
    await get(KUMO, `/orders/${body.order.id}`).expect(401);
    expect((await get(LUMBRE, "/orders", aki.cookie).expect(200)).body).toEqual([]);
  });

  it("refuses items of another shop, unavailable times and malformed orders", async () => {
    const { cookie } = await signUp();
    const valid = await order(KUMO, "cold-brew");
    await post(KUMO, "/orders", { ...valid, lines: [{ itemId: "al-pastor", quantity: 1 }] }, cookie).expect(422);
    await post(KUMO, "/orders", { ...valid, pickupAt: NOW.toISOString() }, cookie).expect(422);
    await post(KUMO, "/orders", { ...valid, lines: [{ itemId: "cold-brew", quantity: -1 }] }, cookie).expect(400);
    await post(KUMO, "/orders", { ...valid, lines: [] }, cookie).expect(400);
    await post(KUMO, "/orders", valid).expect(401);
  });

  it("refuses writes sent from another site, or from another shop", async () => {
    const { cookie } = await signUp();
    const body = await order(KUMO, "cold-brew");
    for (const origin of ["https://evil.example", `http://${LUMBRE}`]) {
      await post(KUMO, "/orders", body, cookie).set("origin", origin).expect(403);
    }
  });
});
