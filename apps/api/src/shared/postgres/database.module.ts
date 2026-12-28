import { Global, Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { type Connection, connect } from "./database.js";

/** `null` without a DATABASE_URL: modules then use their in-memory adapters. */
export const DATABASE = Symbol("DATABASE");

@Global()
@Module({
  providers: [
    {
      provide: DATABASE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Connection | null => {
        const url = config.get<string>("DATABASE_URL");
        return url ? connect(url) : null;
      },
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly database: Connection | null) {}

  async onApplicationShutdown(): Promise<void> {
    await this.database?.$client.end();
  }
}
