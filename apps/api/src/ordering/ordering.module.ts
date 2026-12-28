import { Module } from "@nestjs/common";
import { MenuCatalog } from "../catalog/application/menu-catalog.port.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { CommissionLedger } from "../commission/application/commission-ledger.port.js";
import { CommissionModule } from "../commission/commission.module.js";
import { Clock, SystemClock } from "../shared/clock.port.js";
import type { MedusaClient } from "../shared/medusa/medusa-client.js";
import { MEDUSA } from "../shared/medusa/medusa.module.js";
import { OrdersController } from "./adapters/http/orders.controller.js";
import { InMemoryOrderRepository } from "./adapters/in-memory/in-memory-order-repository.js";
import { InMemoryPaymentGateway } from "./adapters/in-memory/in-memory-payment-gateway.js";
import { MedusaOrderRepository } from "./adapters/medusa/medusa-order-repository.js";
import { OrderRepository } from "./application/order-repository.port.js";
import { PaymentGateway } from "./application/payment-gateway.port.js";
import { PlaceOrder } from "./application/place-order.js";

@Module({
  imports: [CatalogModule, CommissionModule],
  controllers: [OrdersController],
  providers: [
    { provide: Clock, useFactory: () => new SystemClock() },
    {
      provide: OrderRepository,
      inject: [MEDUSA],
      useFactory: (medusa: MedusaClient | null) =>
        medusa ? new MedusaOrderRepository(medusa) : new InMemoryOrderRepository(),
    },
    { provide: PaymentGateway, useFactory: () => new InMemoryPaymentGateway() },
    {
      provide: PlaceOrder,
      inject: [MenuCatalog, OrderRepository, PaymentGateway, CommissionLedger, Clock],
      useFactory: (...ports: ConstructorParameters<typeof PlaceOrder>) => new PlaceOrder(...ports),
    },
  ],
})
export class OrderingModule {}
