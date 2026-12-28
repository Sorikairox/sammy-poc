import { loadStripe } from "@stripe/stripe-js/pure";
import { GatewayError, type PaymentForm, type PaymentFormRequest } from "../../application/ports";

export interface StripeOptions {
  publishableKey: string;
  /** The shop's own account: the payment is made there. */
  accountId: string;
}

/** Stripe's Payment Element. Card numbers go from its frame to Stripe, never through us. */
export async function openStripePaymentForm(
  { publishableKey, accountId }: StripeOptions,
  { amount, currency, palette }: PaymentFormRequest,
): Promise<PaymentForm> {
  const stripe = await loadStripe(publishableKey, { stripeAccount: accountId, locale: "ja" });
  if (!stripe) throw new Error("Stripe.js didn't load");
  // Must match what the API creates the payment with.
  const elements = stripe.elements({
    mode: "payment",
    amount,
    currency: currency.toLowerCase(),
    captureMethod: "manual",
    allowedPaymentMethodTypes: ["card"],
    appearance: {
      variables: {
        colorPrimary: palette.primary,
        colorBackground: palette.surface,
        colorText: palette.text,
        colorTextSecondary: palette.mutedText,
        colorTextPlaceholder: palette.mutedText,
        borderRadius: "8px",
      },
    },
  });
  const element = elements.create("payment");

  return {
    mount: (container) => element.mount(container),
    unmount: () => element.unmount(),
    tokenize: async () => {
      const { error: incomplete } = await elements.submit();
      if (incomplete) throw new GatewayError(incomplete.message ?? "お支払い情報をご確認ください");
      const { confirmationToken, error } = await stripe.createConfirmationToken({ elements });
      if (error) throw new GatewayError(error.message ?? "お支払い情報をご確認ください");
      return confirmationToken.id;
    },
    authenticate: async (clientSecret) => {
      const { error } = await stripe.handleNextAction({ clientSecret });
      if (error) throw new GatewayError("本人認証が完了しませんでした。もう一度お試しください");
    },
  };
}
