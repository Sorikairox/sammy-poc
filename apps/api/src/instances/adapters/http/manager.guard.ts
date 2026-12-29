import { createHash, timingSafeEqual } from "node:crypto";
import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { managerToken } from "../medusa/medusa-environment.js";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Lets in whoever knows the master secret. Being on the same machine isn't enough: web pages there are, too. */
@Injectable()
export class ManagerGuard implements CanActivate {
  private readonly expected: Buffer;

  constructor(config: ConfigService) {
    this.expected = digest(`Bearer ${managerToken(config.getOrThrow<string>("COMMERCE_MASTER_SECRET"))}`);
  }

  canActivate(context: ExecutionContext): boolean {
    const { authorization = "" } = context.switchToHttp().getRequest<Request>().headers;
    if (timingSafeEqual(digest(authorization), this.expected)) return true;
    throw new UnauthorizedException();
  }
}
