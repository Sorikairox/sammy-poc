import { StandardSchemaValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";

/** Shared by `main.ts` and the end-to-end tests, so that tests run the real thing. */
export function configureApp(app: NestExpressApplication): void {
  app.set("trust proxy", app.get(ConfigService).getOrThrow<number>("TRUST_PROXY"));
  app.use(helmet());
  app.enableCsrfProtection();
  app.setGlobalPrefix("api");
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
}
