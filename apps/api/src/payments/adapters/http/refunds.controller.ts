import { Controller, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import { CurrentTenant } from "../../../tenancy/adapters/http/current-tenant.decorator.js";
import type { Tenant } from "../../../tenancy/domain/tenant.js";
import { PaymentGateway, type RefundStatus } from "../../application/payment-gateway.port.js";
import { ShopInstanceGuard } from "../../../tenancy/adapters/http/shop-instance.guard.js";

/** For the shop's own Medusa, where its owner cancels orders. Not for buyers. */
@Public()
@UseGuards(ShopInstanceGuard)
@Controller("shop-instance/payments/:id/refund")
export class RefundsController {
  constructor(private readonly payments: PaymentGateway) {}

  @Get()
  async status(@CurrentTenant() { id }: Tenant, @Param("id") paymentId: string): Promise<{ status: RefundStatus }> {
    return { status: await this.payments.refundStatus(id, paymentId) };
  }

  @Post()
  @HttpCode(200)
  async refund(@CurrentTenant() { id }: Tenant, @Param("id") paymentId: string): Promise<{ status: RefundStatus }> {
    await this.payments.refund(id, paymentId);
    return { status: await this.payments.refundStatus(id, paymentId) };
  }
}
