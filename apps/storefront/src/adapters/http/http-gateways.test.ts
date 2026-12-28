import { GatewayError } from "../../application/ports";
import { createHttpGateways } from "./http-gateways";

const forms = { stripe: vi.fn(), demo: vi.fn() };
const gateways = createHttpGateways(forms);

/** Bodies below are copied from the running API. */
function apiAnswers(status: number, body?: object) {
  const fetch = vi.fn(async () => new Response(body && JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

it("posts JSON to the page's own origin", async () => {
  const fetch = apiAnswers(201, { id: "order" });
  const lines = [{ itemId: "latte", quantity: 1 }];
  const request = { requestId: "r", pickupAt: "2026-06-10T01:15:00.000Z", lines, payment: { token: "t" } };
  expect(await gateways.orders.place(request)).toEqual({ id: "order" });
  expect(fetch).toHaveBeenCalledWith("/api/orders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
});

it("unwraps the menu and pickup times", async () => {
  apiAnswers(200, { items: [], slots: ["2026-06-10T01:15:00.000Z"] });
  expect(await gateways.shop.menu()).toEqual([]);
  expect(await gateways.shop.pickupSlots()).toEqual(["2026-06-10T01:15:00.000Z"]);
});

it("answers null for no shop, nobody signed in and no such order", async () => {
  apiAnswers(404, { message: "There is no shop at this address", error: "Not Found", statusCode: 404 });
  expect(await gateways.shop.get()).toBeNull();
  expect(await gateways.orders.get("x")).toBeNull();
  apiAnswers(401, { message: "Unauthorized", statusCode: 401, errorCode: "missing_credentials" });
  expect(await gateways.account.current()).toBeNull();
});

it("does not mistake a broken API for a missing shop", async () => {
  apiAnswers(502);
  await expect(gateways.shop.get()).rejects.toThrow("The API answered 502");
});

it("signs out, which answers without a body", async () => {
  apiAnswers(204);
  await expect(gateways.account.signOut()).resolves.toBeUndefined();
});

it("passes on messages written for buyers", async () => {
  apiAnswers(401, { statusCode: 401, message: "メールアドレスまたはパスワードが正しくありません", error: "unauthorized" });
  await expect(gateways.account.signIn({ email: "a@b.co", password: "x" })).rejects.toEqual(
    new GatewayError("メールアドレスまたはパスワードが正しくありません"),
  );
});

it("keeps technical messages from buyers", async () => {
  const signIn = () => gateways.account.signIn({ email: "a@b.co", password: "x" });
  apiAnswers(400, { message: ["email: Invalid email address"], error: "Bad Request", statusCode: 400 });
  await expect(signIn()).rejects.not.toBeInstanceOf(GatewayError);
  apiAnswers(403, { message: "Cross-origin request detected", error: "Forbidden", statusCode: 403 });
  await expect(signIn()).rejects.not.toBeInstanceOf(GatewayError);
  apiAnswers(429, { statusCode: 429, message: "ThrottlerException: Too Many Requests" });
  await expect(signIn()).rejects.toThrow("試行回数が多すぎます");
});

it("asks to sign in when the session ended before ordering", async () => {
  apiAnswers(401, { message: "Unauthorized", statusCode: 401, errorCode: "missing_credentials" });
  await expect(gateways.orders.place({ requestId: "r", pickupAt: "", lines: [], payment: { token: "t" } })).rejects.toEqual(
    new GatewayError("ログインしてください"),
  );
});

it("opens the payment form the shop uses, if it can be paid", async () => {
  const request = { amount: 1240, currency: "JPY", palette: {} as never };
  apiAnswers(200, { provider: "none" });
  expect(await gateways.payments.open(request)).toBeNull();
  const options = { provider: "stripe", publishableKey: "pk", accountId: "acct_1" };
  apiAnswers(200, options);
  await gateways.payments.open(request);
  expect(forms.stripe).toHaveBeenCalledExactlyOnceWith(options, request);
  expect(forms.demo).not.toHaveBeenCalled();
});
