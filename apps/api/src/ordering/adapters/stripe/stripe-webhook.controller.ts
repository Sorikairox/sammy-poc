import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  type RawBodyRequest,
  Req,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import type { Request } from "express";
import type Stripe from "stripe";
import { STRIPE, type StripeConnection } from "../../../payments/payments.module.js";
import { RecoverPayment } from "../../application/recover-payment.js";

type PaymentEvent = Extract<
  Stripe.Event,
  { type: "payment_intent.amount_capturable_updated" | "payment_intent.succeeded" }
>;
const isPaymentEvent = (event: Stripe.Event): event is PaymentEvent =>
  event.type === "payment_intent.amount_capturable_updated" || event.type === "payment_intent.succeeded";

/**
 * Stripe calls this when money is held or taken on a shop's account. The shop is the owner
 * of that account: a payment's metadata wouldn't do, since shops can edit it.
 */
@Public()
@Controller("stripe/webhook")
export class StripeWebhookController {
  constructor(
    @Inject(STRIPE) private readonly stripe: StripeConnection | null,
    private readonly recover: RecoverPayment,
  ) {}

  @Post()
  @HttpCode(204)
  async receive(@Req() request: RawBodyRequest<Request>, @Headers("stripe-signature") signature = ""): Promise<void> {
    if (!this.stripe) throw new NotFoundException();
    const event = this.verify(this.stripe, request.rawBody ?? Buffer.alloc(0), signature);
    if (!isPaymentEvent(event) || !event.account) return;

    const tenantId = await this.stripe.accounts.tenantOf(event.account);
    if (!tenantId) return;
    const result = await this.recover.execute(tenantId, event.data.object.id, new Date(event.created * 1000));
    // Stripe sends it again later.
    if (result === "retry") throw new ServiceUnavailableException("The order isn't there yet");
  }

  private verify({ client, webhookSecret }: StripeConnection, body: Buffer, signature: string): Stripe.Event {
    try {
      return client.webhooks.constructEvent(body, signature, webhookSecret);
    } catch {
      throw new BadRequestException("Invalid signature");
    }
  }
}
