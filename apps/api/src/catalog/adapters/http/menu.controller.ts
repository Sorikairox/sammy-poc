import { Controller, Get } from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import type { MenuResponse } from "@sammy/contracts";
import { CurrentTenant } from "../../../tenancy/adapters/http/current-tenant.decorator.js";
import type { Tenant } from "../../../tenancy/domain/tenant.js";
import { MenuCatalog } from "../../application/menu-catalog.port.js";
import { isSoldOut } from "../../domain/menu-item.js";

@Public()
@Controller("menu")
export class MenuController {
  constructor(private readonly catalog: MenuCatalog) {}

  @Get()
  async list(@CurrentTenant() tenant: Tenant): Promise<MenuResponse> {
    const items = await this.catalog.list(tenant.id);
    // Field by field: the shop's costs and stock must not leave the platform.
    return {
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        price: item.price,
        soldOut: isSoldOut(item),
      })),
    };
  }
}
