import { Controller, Get } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import type { ShopResponse } from "@sammy/contracts";
import type { Tenant } from "../../domain/tenant.js";
import { CurrentTenant } from "./current-tenant.decorator.js";

@Public()
@Controller("shop")
export class ShopController {
  @Get()
  get(@CurrentTenant() tenant: Tenant): ShopResponse {
    const { slug, name, tagline, currency, timeZone, pickupAddress, theme } = tenant;
    return { slug, name, tagline, currency, timeZone, pickupAddress, theme };
  }
}
