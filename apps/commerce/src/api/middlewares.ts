import {
  defineMiddlewares,
  errorHandler,
  type MedusaNextFunction,
  type MedusaRequest,
  type MedusaResponse,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { translateMessage } from "../lib/messages"
import { SetCommissionSchema } from "./admin/products/[id]/commission/validators"
import { PickupSettingsSchema } from "./admin/pickup-settings/validators"
import { keepStockTracked } from "./admin/products/keep-stock-tracked"
import { SetStockSchema } from "./admin/stock/[id]/validators"
import { authenticatePlatform } from "./platform/authenticate-platform"
import { FindOrdersSchema, PlaceOrderSchema } from "./platform/validators"

const handleError = errorHandler()

/** The admin keeps the chosen language in this cookie. */
function handleErrorInAdminLanguage(
  error: Error,
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
): void {
  if (typeof error?.message === "string") {
    error.message = translateMessage(error.message, req.cookies?.lng)
  }
  handleError(error, req, res, next)
}

export default defineMiddlewares({
  errorHandler: handleErrorInAdminLanguage,
  routes: [
    { matcher: "/platform*", middlewares: [authenticatePlatform] },
    {
      matcher: "/platform/orders",
      method: "POST",
      middlewares: [validateAndTransformBody(PlaceOrderSchema)],
    },
    {
      matcher: "/platform/orders",
      method: "GET",
      middlewares: [validateAndTransformQuery(FindOrdersSchema, {})],
    },
    {
      matcher: "/platform/orders/:id",
      method: "GET",
      middlewares: [validateAndTransformQuery(FindOrdersSchema, {})],
    },
    {
      matcher: "/admin/products*",
      method: "POST",
      middlewares: [keepStockTracked],
    },
    {
      matcher: "/admin/products/:id/commission",
      method: "POST",
      middlewares: [validateAndTransformBody(SetCommissionSchema)],
    },
    {
      matcher: "/admin/pickup-settings",
      method: "POST",
      middlewares: [validateAndTransformBody(PickupSettingsSchema)],
    },
    {
      matcher: "/admin/stock/:id",
      method: "POST",
      middlewares: [validateAndTransformBody(SetStockSchema)],
    },
  ],
})
