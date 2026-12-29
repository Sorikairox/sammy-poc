import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import { z } from "zod";
import { TenantDirectory } from "../../application/tenant-directory.port.js";
import type { Tenant } from "../../domain/tenant.js";
import { CurrentTenant } from "./current-tenant.decorator.js";
import { ShopInstanceGuard } from "./shop-instance.guard.js";

const settingsSchema = z.object({ nextDayPickup: z.boolean() });
type PickupSettings = z.infer<typeof settingsSchema>;

/** For the shop's own Medusa, where its owner is signed in. Not for buyers. */
@Public()
@UseGuards(ShopInstanceGuard)
@Controller("shop-instance/pickup-settings")
export class PickupSettingsController {
  constructor(private readonly tenants: TenantDirectory) {}

  @Get()
  get(@CurrentTenant() { nextDayPickup }: Tenant): PickupSettings {
    return { nextDayPickup };
  }

  @Post()
  @HttpCode(200)
  async set(
    @CurrentTenant() { id }: Tenant,
    @Body({ schema: settingsSchema }) { nextDayPickup }: PickupSettings,
  ): Promise<PickupSettings> {
    await this.tenants.setNextDayPickup(id, nextDayPickup);
    return { nextDayPickup };
  }
}
