import { Module } from "@nestjs/common";
import { MenuController } from "./adapters/http/menu.controller.js";
import { demoMenus } from "./adapters/in-memory/demo-menus.js";
import { InMemoryMenuCatalog } from "./adapters/in-memory/in-memory-menu-catalog.js";
import { MenuCatalog } from "./application/menu-catalog.port.js";

@Module({
  controllers: [MenuController],
  providers: [{ provide: MenuCatalog, useFactory: () => new InMemoryMenuCatalog(demoMenus) }],
  exports: [MenuCatalog],
})
export class CatalogModule {}
