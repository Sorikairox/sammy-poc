import { createParamDecorator, type ExecutionContext, NotFoundException } from "@nestjs/common";
import type { TenantRequest } from "./tenant.middleware.js";

/** The shop this request was sent to. Answers 404 when the subdomain belongs to nobody. */
export const CurrentTenant = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { tenant } = context.switchToHttp().getRequest<TenantRequest>();
  if (!tenant) throw new NotFoundException("There is no shop at this address");
  return tenant;
});
