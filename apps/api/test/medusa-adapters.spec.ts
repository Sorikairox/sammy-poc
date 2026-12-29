import { MedusaMenuCatalog } from "../src/catalog/adapters/medusa/medusa-menu-catalog.js";
import { MedusaOrderRepository } from "../src/ordering/adapters/medusa/medusa-order-repository.js";
import { MedusaClient } from "../src/shared/medusa/medusa-client.js";

const urls: Record<string, string> = { tenant_kumo: "http://kumo:9001", tenant_lumbre: "http://lumbre:9002" };
const client = new MedusaClient(async (tenantId) => urls[tenantId] ?? null, "a secret for tests");

function medusaAnswers(status: number, body: object) {
  const fetch = vi.fn(async (_url: URL, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
afterEach(() => vi.unstubAllGlobals());

const item = {
  id: "variant_1",
  name: "Flat white",
  description: "",
  category: "Coffee",
  price: 620,
  cost: 160,
  taxRateBps: 800,
  commissionRateBps: 300,
  stock: 5,
};

it("asks each shop's own Medusa, with a token only that one accepts", async () => {
  const fetch = medusaAnswers(200, { items: [item] });
  const catalog = new MedusaMenuCatalog(client);
  expect(await catalog.list("tenant_kumo")).toEqual([item]);
  await catalog.list("tenant_lumbre");

  const [[kumo, asKumo], [lumbre, asLumbre]] = fetch.mock.calls;
  expect([kumo.host, lumbre.host]).toEqual(["kumo:9001", "lumbre:9002"]);
  expect(asKumo.headers).not.toEqual(asLumbre.headers);
  await expect(catalog.list("tenant_nobody")).rejects.toThrow("no Medusa instance");
});

it("refuses a commission below 3%, even when Medusa sends it", async () => {
  medusaAnswers(200, { items: [{ ...item, commissionRateBps: 299 }] });
  await expect(new MedusaMenuCatalog(client).list("tenant_kumo")).rejects.toThrow("at least 3%");
});

it("tells a missing order from a broken Medusa", async () => {
  const orders = new MedusaOrderRepository(client);
  medusaAnswers(404, { message: "Order not found" });
  expect(await orders.findById("tenant_kumo", "buyer", "order")).toBeNull();
  medusaAnswers(500, {});
  await expect(orders.findById("tenant_kumo", "buyer", "order")).rejects.toThrow("answered 500");
});
