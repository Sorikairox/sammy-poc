import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthenticationModule, PasswordHasher } from "@nestjs/authentication";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuthController } from "./adapters/http/auth.controller.js";
import { BuyerSession } from "./adapters/http/buyer-session.provider.js";
import { InMemoryBuyerRepository } from "./adapters/in-memory/in-memory-buyer-repository.js";
import { ScryptPasswordHashing } from "./adapters/nest/scrypt-password-hashing.js";
import { BuyerAccounts } from "./application/buyer-accounts.js";
import { BuyerRepository } from "./application/buyer-repository.port.js";
import { PasswordHashing } from "./application/password-hashing.port.js";

@Module({
  imports: [
    // Sessions live in memory for now, and this module refuses to start that way
    // with NODE_ENV=production.
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        session: {
          cookie: {
            secure: config.get("NODE_ENV") === "production",
            // The platform's domain here signs buyers in to every shop at once.
            domain: config.get<string>("SESSION_COOKIE_DOMAIN"),
          },
        },
      }),
    }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 20 }] }),
  ],
  controllers: [AuthController],
  providers: [
    BuyerSession,
    { provide: BuyerRepository, useFactory: () => new InMemoryBuyerRepository() },
    {
      provide: PasswordHashing,
      inject: [PasswordHasher],
      useFactory: (hasher: PasswordHasher) => new ScryptPasswordHashing(hasher),
    },
    {
      provide: BuyerAccounts,
      inject: [BuyerRepository, PasswordHashing],
      useFactory: (buyers: BuyerRepository, passwords: PasswordHashing) => new BuyerAccounts(buyers, passwords),
    },
  ],
})
export class IdentityModule {}
