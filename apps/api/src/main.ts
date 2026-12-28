import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";

const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
configureApp(app);
await app.listen(app.get(ConfigService).getOrThrow<number>("PORT"));
