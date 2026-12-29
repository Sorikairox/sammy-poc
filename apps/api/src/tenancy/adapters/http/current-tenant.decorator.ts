import { createParamDecorator, type ExecutionContext, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import type { TenantRequest } from "./tenant.middleware.js";

/** The shop this request was sent to. Answers 404 when the subdomain belongs to nobody, and 503 when the shop is stopped. */
export const CurrentTenant = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { tenant } = context.switchToHttp().getRequest<TenantRequest>();
  if (!tenant) throw new NotFoundException("お店が見つかりません");
  if (!tenant.running) {
    throw new ServiceUnavailableException({
      statusCode: 503,
      error: "closed",
      message: "現在、オンライン注文を休止しています。お店に直接お問い合わせください。",
    });
  }
  return tenant;
});
