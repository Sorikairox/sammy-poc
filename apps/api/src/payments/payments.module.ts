import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Stripe from "stripe";
import type { Database } from "../shared/postgres/database.js";
import { DATABASE } from "../shared/postgres/database.module.js";
import { PaymentAccountController } from "./adapters/http/payment-account.controller.js";
import { PaymentsController } from "./adapters/http/payments.controller.js";
import { RefundsController } from "./adapters/http/refunds.controller.js";
import { InMemoryPaymentAccounts } from "./adapters/in-memory/in-memory-payment-accounts.js";
import { InMemoryPaymentGateway } from "./adapters/in-memory/in-memory-payment-gateway.js";
import { StripeAccountStore } from "./adapters/stripe/stripe-account-store.js";
import { StripePaymentAccounts } from "./adapters/stripe/stripe-payment-accounts.js";
import { StripePaymentGateway } from "./adapters/stripe/stripe-payment-gateway.js";
import { PaymentAccounts } from "./application/payment-accounts.port.js";
import { PaymentGateway } from "./application/payment-gateway.port.js";

/** `null` without a STRIPE_SECRET_KEY: payments are then play money. */
export const STRIPE = Symbol("STRIPE");
export interface StripeConnection {
  client: Stripe;
  accounts: StripeAccountStore;
  publishableKey: string;
  webhookSecret: string;
}

@Module({
  controllers: [PaymentsController, PaymentAccountController, RefundsController],
  providers: [
    {
      provide: STRIPE,
      inject: [DATABASE, ConfigService],
      useFactory: (database: Database | null, config: ConfigService): StripeConnection | null => {
        const key = config.get<string>("STRIPE_SECRET_KEY");
        if (!key || !database) return null;
        const url = config.get<string>("STRIPE_API_URL");
        const { hostname, port, protocol } = new URL(url ?? "https://api.stripe.com");
        const client = new Stripe(key, {
          maxNetworkRetries: 2,
          host: hostname,
          port: port || undefined,
          protocol: protocol === "http:" ? "http" : "https",
        });
        return {
          client,
          accounts: new StripeAccountStore(database),
          publishableKey: config.getOrThrow<string>("STRIPE_PUBLISHABLE_KEY"),
          webhookSecret: config.getOrThrow<string>("STRIPE_WEBHOOK_SECRET"),
        };
      },
    },
    {
      provide: PaymentGateway,
      inject: [STRIPE],
      useFactory: (stripe: StripeConnection | null) =>
        stripe ? new StripePaymentGateway(stripe.client, stripe.accounts) : new InMemoryPaymentGateway(),
    },
    {
      provide: PaymentAccounts,
      inject: [STRIPE],
      useFactory: (stripe: StripeConnection | null) =>
        stripe
          ? new StripePaymentAccounts(stripe.client, stripe.accounts, stripe.publishableKey)
          : new InMemoryPaymentAccounts(),
    },
  ],
  exports: [STRIPE, PaymentGateway],
})
export class PaymentsModule {}
