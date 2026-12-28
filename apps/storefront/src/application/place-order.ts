import type { OrderResponse, PlaceOrderRequest } from "@sammy/contracts";
import type { Gateways, PaymentForm } from "./ports";

/** Orders and pays. Asks the buyer to confirm with their bank when the bank wants that. */
export async function placeOrder(
  orders: Gateways["orders"],
  form: PaymentForm,
  request: Omit<PlaceOrderRequest, "payment">,
): Promise<OrderResponse> {
  const answer = await orders.place({ ...request, payment: { token: await form.tokenize() } });
  if ("order" in answer) return answer.order;

  const { paymentId, clientSecret } = answer.authenticate;
  await form.authenticate(clientSecret);
  const paid = await orders.place({ ...request, payment: { id: paymentId } });
  if ("order" in paid) return paid.order;
  throw new Error("The payment still needs authentication");
}
