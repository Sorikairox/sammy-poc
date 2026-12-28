import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { ResolveTenant } from "../../application/resolve-tenant.js";
import type { Tenant } from "../../domain/tenant.js";

export interface TenantRequest extends Request {
  tenant?: Tenant | null;
}

/** The subdomain is the only source of the tenant: never a header, body or query parameter. */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly resolveTenant: ResolveTenant) {}

  async use(request: TenantRequest, _response: Response, next: NextFunction): Promise<void> {
    request.tenant = await this.resolveTenant.fromHost(request.headers.host ?? "");
    next();
  }
}
