import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import { z } from "zod";
import { CurrentTenant } from "../../../tenancy/adapters/http/current-tenant.decorator.js";
import type { Tenant } from "../../../tenancy/domain/tenant.js";
import { PaymentAccounts, type PaymentAccountStatus } from "../../application/payment-accounts.port.js";
import { ShopInstanceGuard } from "../../../tenancy/adapters/http/shop-instance.guard.js";

const onboardingSchema = z.object({ ownerEmail: z.email(), returnUrl: z.url({ protocol: /^https?$/ }) });

/** For the shop's own Medusa, where its owner is signed in. Not for buyers. */
@Public()
@UseGuards(ShopInstanceGuard)
@Controller("shop-instance/payment-account")
export class PaymentAccountController {
  constructor(private readonly accounts: PaymentAccounts) {}

  @Get()
  async status(@CurrentTenant() { id }: Tenant): Promise<{ status: PaymentAccountStatus }> {
    return { status: await this.accounts.status(id) };
  }

  @Post("onboarding")
  async onboard(
    @CurrentTenant() { id, name, currency }: Tenant,
    @Body({ schema: onboardingSchema }) body: z.infer<typeof onboardingSchema>,
  ): Promise<{ url: string }> {
    return { url: await this.accounts.onboard({ tenantId: id, shopName: name, currency, ...body }) };
  }
}
