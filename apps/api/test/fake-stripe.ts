import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

type Json = Record<string, any>;

/**
 * The little of Stripe that we use, with its state, for tests. Payments belong to
 * the connected account in the `Stripe-Account` header, as with direct charges.
 */
export async function fakeStripe(port = 0) {
  const intents = new Map<string, Json>();
  const accounts = new Map<string, Json>();
  const refunds: Json[] = [];
  /** `short`: the shop's balance doesn't cover a refund. */
  const balance = { short: false };
  const answers = new Map<string, [number, Json]>();

  const newAccount = (body: Json): Json => {
    const card_payments = { status: "restricted", status_details: [] };
    const account = { ...body, id: `acct_${accounts.size + 1}`, object: "v2.core.account" };
    accounts.set(account.id, { ...account, configuration: { merchant: { capabilities: { card_payments } } } });
    return account;
  };
  const failure = (status: number, type: string, message: string): [number, Json] => [status, { error: { type, message } }];

  const newIntent = (account: string, body: Json): [number, Json] => {
    const token = String(body.confirmation_token);
    if (token.startsWith("decline")) return failure(402, "card_error", "Your card was declined.");
    const id = `pi_${intents.size + 1}`;
    const intent = {
      id,
      object: "payment_intent",
      account,
      amount: Number(body.amount),
      currency: body.currency,
      application_fee_amount: body.application_fee_amount ? Number(body.application_fee_amount) : null,
      client_secret: `${id}_secret`,
      metadata: { buyerId: body["metadata[buyerId]"], requestId: body["metadata[requestId]"] },
      status: token.startsWith("authenticate") ? "requires_action" : "requires_capture",
    };
    intents.set(id, intent);
    return [200, intent];
  };

  const refundsOf = (id: string) => refunds.filter(({ payment_intent }) => payment_intent === id);
  const newRefund = (account: string, body: Json): [number, Json] => {
    const intent = intents.get(body.payment_intent);
    if (intent?.account !== account) return failure(404, "invalid_request_error", "No such payment_intent");
    if (intent.status !== "succeeded") return failure(400, "invalid_request_error", "Nothing to refund");
    const left = intent.amount - refundsOf(intent.id).reduce((sum, { amount }) => sum + amount, 0);
    if (left <= 0) return failure(400, "invalid_request_error", "Already refunded");
    const refund = { ...body, id: `re_${refunds.length + 1}`, object: "refund", amount: Number(body.amount ?? left) };
    refunds.push({ ...refund, status: balance.short ? "pending" : "succeeded" });
    return [200, refunds.at(-1)!];
  };

  const route = (method: string, path: string, account: string, body: Json, query: URLSearchParams): [number, Json] => {
    if (path === "/v1/refunds" && method === "POST") return newRefund(account, body);
    if (path === "/v1/refunds") return [200, { object: "list", data: refundsOf(query.get("payment_intent") ?? "") }];
    if (path === "/v2/core/accounts" && method === "POST") return [200, newAccount(body)];
    if (path === "/v2/core/account_links") return [200, { url: `https://connect.stripe.example/${body.account}` }];
    if (path.startsWith("/v2/core/accounts/")) return [200, accounts.get(path.split("/")[4]) ?? {}];
    if (path === "/v1/payment_intents" && method === "POST") return newIntent(account, body);

    const [, , , id, action] = path.split("/");
    const intent = intents.get(id);
    if (intent?.account !== account) return failure(404, "invalid_request_error", "No such payment_intent");
    if (action) {
      const allowed = action === "capture" ? ["requires_capture"] : ["requires_capture", "requires_action"];
      if (!allowed.includes(intent.status)) return failure(400, "invalid_request_error", `It is ${intent.status}`);
      intent.status = action === "capture" ? "succeeded" : "canceled";
    }
    return [200, intent];
  };

  const server = createServer(async (request, response) => {
    const { pathname, searchParams } = new URL(request.url ?? "", "http://stripe");
    const text = await read(request);
    const isJson = request.headers["content-type"]?.includes("json");
    const body = isJson && text ? JSON.parse(text) : Object.fromEntries(new URLSearchParams(text));
    const account = String(request.headers["stripe-account"] ?? "");
    const key = request.headers["idempotency-key"] && `${account}:${request.headers["idempotency-key"]}`;
    const answer = (key && answers.get(key)) || route(request.method ?? "", pathname, account, body, searchParams);
    if (key) answers.set(key, answer);
    response.writeHead(answer[0], { "content-type": "application/json" }).end(JSON.stringify(answer[1]));
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));

  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    intents,
    accounts,
    refunds,
    balance,
    /** What finishing Stripe's onboarding does. */
    approve(accountId: string): void {
      accounts.get(accountId)!.configuration.merchant.capabilities.card_payments.status = "active";
    },
    /** What the buyer's bank does. */
    authenticate(paymentId: string): void {
      intents.get(paymentId)!.status = "requires_capture";
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function read(request: IncomingMessage): Promise<string> {
  let text = "";
  for await (const chunk of request) text += chunk;
  return text;
}
