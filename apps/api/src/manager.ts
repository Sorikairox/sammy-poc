/**
 * Runs the shops' Medusas: see `instances/`. A process of its own, because it
 * holds the secret behind every shop's admin logins, which the API must not have.
 * It also keeps the shops up while the API restarts.
 */
import { StandardSchemaValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { ManagerModule } from "./manager.module.js";

const app = await NestFactory.create(ManagerModule);
app.useGlobalPipes(new StandardSchemaValidationPipe());
app.enableShutdownHooks();
// Only for this machine.
await app.listen(app.get(ConfigService).getOrThrow<number>("MANAGER_PORT"), "127.0.0.1");
