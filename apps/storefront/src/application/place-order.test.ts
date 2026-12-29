import type { OrderResponse, PlaceOrderResponse } from "@sammy/contracts";
import { placeOrder } from "./place-order";
import type { Gateways } from "./ports";

const request = { requestId: "r", pickupAt: "", lines: [] };
const order = { id: "1" } as OrderResponse;

function setUp(...answers: PlaceOrderResponse[]) {
  const place = vi.fn(async () => answers.shift()!);
  const form = { mount() {}, unmount() {}, check: async () => {}, tokenize: async () => "token", authenticate: vi.fn(async () => {}) };
  return { place, form, orders: { place } as unknown as Gateways["orders"] };
}

it("orders with the payment details", async () => {
  const { orders, form, place } = setUp({ order });
  expect(await placeOrder(orders, form, request)).toBe(order);
  expect(place).toHaveBeenCalledExactlyOnceWith({ ...request, payment: { token: "token" } });
  expect(form.authenticate).not.toHaveBeenCalled();
});

it("sends the order again once the buyer has confirmed with their bank", async () => {
  const { orders, form, place } = setUp({ authenticate: { paymentId: "pi_1", clientSecret: "s" } }, { order });
  expect(await placeOrder(orders, form, request)).toBe(order);
  expect(form.authenticate).toHaveBeenCalledExactlyOnceWith("s");
  expect(place).toHaveBeenLastCalledWith({ ...request, payment: { id: "pi_1" } });
});

it("doesn't order when the buyer's bank says no", async () => {
  const { orders, form, place } = setUp({ authenticate: { paymentId: "pi_1", clientSecret: "s" } });
  form.authenticate.mockRejectedValueOnce(new Error("no"));
  await expect(placeOrder(orders, form, request)).rejects.toThrow("no");
  expect(place).toHaveBeenCalledOnce();
});
