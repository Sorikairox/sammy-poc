import {
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { SetCommissionSchema } from "./admin/products/[id]/commission/validators"
import { authenticatePlatform } from "./platform/authenticate-platform"
import { FindOrdersSchema, PlaceOrderSchema } from "./platform/validators"

export default defineMiddlewares({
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
      matcher: "/admin/products/:id/commission",
      method: "POST",
      middlewares: [validateAndTransformBody(SetCommissionSchema)],
    },
  ],
})
