import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { CatalogModule } from "./catalog/catalog.module.js";
import { configSchema } from "./config.js";
import { IdentityModule } from "./identity/identity.module.js";
import { OrderingModule } from "./ordering/ordering.module.js";
import { PaymentsModule } from "./payments/payments.module.js";
import { DomainErrorFilter } from "./shared/domain-error.filter.js";
import { MedusaModule } from "./shared/medusa/medusa.module.js";
import { DatabaseModule } from "./shared/postgres/database.module.js";
import { TenancyModule } from "./tenancy/tenancy.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: configSchema }),
    DatabaseModule,
    MedusaModule,
    TenancyModule,
    IdentityModule,
    CatalogModule,
    PaymentsModule,
    OrderingModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: DomainErrorFilter }],
})
export class AppModule {}
