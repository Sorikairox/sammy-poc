import { type MiddlewareConsumer, Module, type NestModule } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ShopController } from "./adapters/http/shop.controller.js";
import { TenantMiddleware } from "./adapters/http/tenant.middleware.js";
import { demoTenants } from "./adapters/in-memory/demo-tenants.js";
import { InMemoryTenantDirectory } from "./adapters/in-memory/in-memory-tenant-directory.js";
import { ResolveTenant } from "./application/resolve-tenant.js";
import { TenantDirectory } from "./application/tenant-directory.port.js";

@Module({
  controllers: [ShopController],
  providers: [
    { provide: TenantDirectory, useFactory: () => new InMemoryTenantDirectory(demoTenants) },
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
