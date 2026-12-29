import type { PaymentForm } from "../../application/ports";

/** Asks for nothing: the API it goes with takes play money. */
export async function openDemoPaymentForm(): Promise<PaymentForm> {
  let container: HTMLElement | undefined;
  return {
    mount: (element) => {
      container = element;
      element.textContent = "デモ環境です。実際のお支払いは発生しません。";
    },
    unmount: () => container?.replaceChildren(),
    check: async () => {},
    tokenize: async () => `demo-${crypto.randomUUID()}`,
    authenticate: async () => {},
  };
}
