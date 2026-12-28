import { Controller, Get } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import type { PaymentOptionsResponse } from "@sammy/contracts";
import { CurrentTenant } from "../../../tenancy/adapters/http/current-tenant.decorator.js";
import type { Tenant } from "../../../tenancy/domain/tenant.js";
import { PaymentAccounts } from "../../application/payment-accounts.port.js";

@Public()
@Controller("payment-options")
export class PaymentsController {
  constructor(private readonly accounts: PaymentAccounts) {}

  @Get()
  async options(@CurrentTenant() { id }: Tenant): Promise<PaymentOptionsResponse> {
    return (await this.accounts.checkoutOptions(id)) ?? { provider: "none" };
  }
}
