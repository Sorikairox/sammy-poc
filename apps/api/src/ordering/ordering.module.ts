import { Module } from "@nestjs/common";
import { MenuCatalog } from "../catalog/application/menu-catalog.port.js";
import { CatalogModule } from "../catalog/catalog.module.js";
import { CommissionLedger } from "../commission/application/commission-ledger.port.js";
import { CommissionModule } from "../commission/commission.module.js";
import { PaymentGateway } from "../payments/application/payment-gateway.port.js";
import { PaymentsModule } from "../payments/payments.module.js";
import { Clock, SystemClock } from "../shared/clock.port.js";
import type { MedusaClient } from "../shared/medusa/medusa-client.js";
import { MEDUSA } from "../shared/medusa/medusa.module.js";
import { OrdersController } from "./adapters/http/orders.controller.js";
import { InMemoryOrderRepository } from "./adapters/in-memory/in-memory-order-repository.js";
import { MedusaOrderRepository } from "./adapters/medusa/medusa-order-repository.js";
import { StripeWebhookController } from "./adapters/stripe/stripe-webhook.controller.js";
import { OrderRepository } from "./application/order-repository.port.js";
import { PlaceOrder } from "./application/place-order.js";
import { RecoverPayment } from "./application/recover-payment.js";
import { SettleOrder } from "./application/settle-order.js";

@Module({
  imports: [CatalogModule, CommissionModule, PaymentsModule],
  controllers: [OrdersController, StripeWebhookController],
  providers: [
    { provide: Clock, useFactory: () => new SystemClock() },
    {
      provide: OrderRepository,
      inject: [MEDUSA],
      useFactory: (medusa: MedusaClient | null) =>
        medusa ? new MedusaOrderRepository(medusa) : new InMemoryOrderRepository(),
    },
    {
      provide: SettleOrder,
      inject: [OrderRepository, PaymentGateway, CommissionLedger, Clock],
      useFactory: (...ports: ConstructorParameters<typeof SettleOrder>) => new SettleOrder(...ports),
    },
    {
      provide: RecoverPayment,
      inject: [OrderRepository, PaymentGateway, SettleOrder, Clock],
      useFactory: (...ports: ConstructorParameters<typeof RecoverPayment>) => new RecoverPayment(...ports),
    },
    {
      provide: PlaceOrder,
      inject: [MenuCatalog, OrderRepository, PaymentGateway, SettleOrder, Clock],
      useFactory: (...ports: ConstructorParameters<typeof PlaceOrder>) => new PlaceOrder(...ports),
    },
  ],
})
export class OrderingModule {}
