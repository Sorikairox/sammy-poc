import { Module } from "@nestjs/common";
import type { Database } from "../shared/postgres/database.js";
import { DATABASE } from "../shared/postgres/database.module.js";
import { InMemoryCommissionLedger } from "./adapters/in-memory/in-memory-commission-ledger.js";
import { PostgresCommissionLedger } from "./adapters/postgres/postgres-commission-ledger.js";
import { CommissionLedger } from "./application/commission-ledger.port.js";

@Module({
  providers: [
    {
      provide: CommissionLedger,
      inject: [DATABASE],
      useFactory: (database: Database | null) =>
        database ? new PostgresCommissionLedger(database) : new InMemoryCommissionLedger(),
    },
  ],
  exports: [CommissionLedger],
})
export class CommissionModule {}
