import { join } from "node:path";
import {
  type BeforeApplicationShutdown,
  Inject,
  Module,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SystemClock } from "../shared/clock.port.js";
import { type Connection, migratePlatform } from "../shared/postgres/database.js";
import { DATABASE } from "../shared/postgres/database.module.js";
import { PostgresTenantRegistry } from "../tenancy/adapters/postgres/postgres-tenant-registry.js";
import { TenantRegistry } from "../tenancy/application/tenant-registry.port.js";
import { InstancesController } from "./adapters/http/instances.controller.js";
import { MedusaInstanceRuntime } from "./adapters/medusa/medusa-instance-runtime.js";
import { InstanceRuntime } from "./application/instance-runtime.port.js";
import { ManageInstances } from "./application/manage-instances.js";

/** Part of the manager only, never of the API that buyers reach. */
@Module({
  controllers: [InstancesController],
  providers: [
    {
      provide: TenantRegistry,
      inject: [DATABASE],
      useFactory: (database: Connection) => new PostgresTenantRegistry(database),
    },
    {
      provide: InstanceRuntime,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new MedusaInstanceRuntime({
          settings: {
            databaseUrl: config.getOrThrow<string>("DATABASE_URL"),
            masterSecret: config.getOrThrow<string>("COMMERCE_MASTER_SECRET"),
            platformSecret: config.getOrThrow<string>("COMMERCE_PLATFORM_SECRET"),
            platformDomain: config.getOrThrow<string>("PLATFORM_DOMAIN"),
            apiUrl: config.getOrThrow<string>("PLATFORM_API_URL"),
            adminUrl: config.get<string>("ADMIN_URL"),
          },
          directory: join(import.meta.dirname, "../../../commerce"),
          production: config.get("NODE_ENV") === "production",
        }),
    },
    {
      provide: ManageInstances,
      inject: [TenantRegistry, InstanceRuntime, ConfigService],
      useFactory: (shops: TenantRegistry, runtime: InstanceRuntime, config: ConfigService) =>
        new ManageInstances(shops, runtime, new SystemClock(), config.getOrThrow<string>("INSTANCES_HOST")),
    },
  ],
})
export class InstancesModule implements OnApplicationBootstrap, BeforeApplicationShutdown {
  constructor(
    @Inject(DATABASE) private readonly database: Connection,
    private readonly instances: ManageInstances,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await migratePlatform(this.database);
    await this.instances.resume();
  }

  /** Before the database's connections close. */
  async beforeApplicationShutdown(): Promise<void> {
    await this.instances.shutdown();
  }
}
