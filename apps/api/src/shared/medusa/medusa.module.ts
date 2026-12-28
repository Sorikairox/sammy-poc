import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PostgresTenantDirectory } from "../../tenancy/adapters/postgres/postgres-tenant-directory.js";
import type { Database } from "../postgres/database.js";
import { DATABASE } from "../postgres/database.module.js";
import { MedusaClient } from "./medusa-client.js";

/** `null` when the API runs on in-memory adapters. */
export const MEDUSA = Symbol("MEDUSA");

@Global()
@Module({
  providers: [
    {
      provide: MEDUSA,
      inject: [DATABASE, ConfigService],
      useFactory: (database: Database | null, config: ConfigService): MedusaClient | null => {
        if (!database) return null;
        const directory = new PostgresTenantDirectory(database);
        return new MedusaClient(
          (tenantId) => directory.commerceUrlOf(tenantId),
          config.getOrThrow<string>("COMMERCE_PLATFORM_SECRET"),
        );
      },
    },
  ],
  exports: [MEDUSA],
})
export class MedusaModule {}
