import { Module } from "@nestjs/common";
import { InMemoryCommissionLedger } from "./adapters/in-memory/in-memory-commission-ledger.js";
import { CommissionLedger } from "./application/commission-ledger.port.js";

@Module({
  providers: [{ provide: CommissionLedger, useFactory: () => new InMemoryCommissionLedger() }],
  exports: [CommissionLedger],
})
export class CommissionModule {}
