import { type MiddlewareConsumer, Module, type NestModule } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Database } from "../shared/postgres/database.js";
import { DATABASE } from "../shared/postgres/database.module.js";
import { PickupSettingsController } from "./adapters/http/pickup-settings.controller.js";
import { ShopController } from "./adapters/http/shop.controller.js";
import { TenantMiddleware } from "./adapters/http/tenant.middleware.js";
import { demoTenants } from "./adapters/in-memory/demo-tenants.js";
import { InMemoryTenantDirectory } from "./adapters/in-memory/in-memory-tenant-directory.js";
import { PostgresTenantDirectory } from "./adapters/postgres/postgres-tenant-directory.js";
import { ResolveTenant } from "./application/resolve-tenant.js";
import { TenantDirectory } from "./application/tenant-directory.port.js";

@Module({
  controllers: [ShopController, PickupSettingsController],
  providers: [
    {
      provide: TenantDirectory,
      inject: [DATABASE],
      useFactory: (database: Database | null) =>
        database ? new PostgresTenantDirectory(database) : new InMemoryTenantDirectory(demoTenants),
    },
    {
      provide: ResolveTenant,
      inject: [TenantDirectory, ConfigService],
      useFactory: (tenants: TenantDirectory, config: ConfigService) =>
        new ResolveTenant(tenants, config.getOrThrow<string>("PLATFORM_DOMAIN")),
    },
  ],
})
export class TenancyModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TenantMiddleware).forRoutes("{*path}");
  }
}
