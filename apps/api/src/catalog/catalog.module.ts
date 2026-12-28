import { Module } from "@nestjs/common";
import type { MedusaClient } from "../shared/medusa/medusa-client.js";
import { MEDUSA } from "../shared/medusa/medusa.module.js";
import { MenuController } from "./adapters/http/menu.controller.js";
import { demoMenus } from "./adapters/in-memory/demo-menus.js";
import { InMemoryMenuCatalog } from "./adapters/in-memory/in-memory-menu-catalog.js";
import { MedusaMenuCatalog } from "./adapters/medusa/medusa-menu-catalog.js";
import { MenuCatalog } from "./application/menu-catalog.port.js";

@Module({
  controllers: [MenuController],
  providers: [
    {
      provide: MenuCatalog,
      inject: [MEDUSA],
      useFactory: (medusa: MedusaClient | null) =>
        medusa ? new MedusaMenuCatalog(medusa) : new InMemoryMenuCatalog(demoMenus),
    },
  ],
  exports: [MenuCatalog],
})
export class CatalogModule {}
