import { createHash, timingSafeEqual } from "node:crypto";
import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { platformToken } from "../../../shared/medusa/medusa-client.js";
import type { TenantRequest } from "../../../tenancy/adapters/http/tenant.middleware.js";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Lets in the Medusa of the shop this request is for, and no other shop's. */
@Injectable()
export class ShopInstanceGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const { tenant, headers } = context.switchToHttp().getRequest<TenantRequest>();
    const secret = this.config.get<string>("COMMERCE_PLATFORM_SECRET");
    if (tenant && secret) {
      const expected = `Bearer ${platformToken(secret, tenant.id)}`;
      if (timingSafeEqual(digest(headers.authorization ?? ""), digest(expected))) return true;
    }
    throw new UnauthorizedException();
  }
}
