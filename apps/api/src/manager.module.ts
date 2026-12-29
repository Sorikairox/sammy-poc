import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { managerConfigSchema } from "./config.js";
import { InstancesModule } from "./instances/instances.module.js";
import { DomainErrorFilter } from "./shared/domain-error.filter.js";
import { DatabaseModule } from "./shared/postgres/database.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: managerConfigSchema }),
    DatabaseModule,
    InstancesModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: DomainErrorFilter }],
})
export class ManagerModule {}
