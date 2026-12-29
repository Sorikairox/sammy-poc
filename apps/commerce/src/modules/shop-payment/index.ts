import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import ShopPaymentProvider from "./service"

/** Medusa's name for it: `pp_`, the service's identifier, then the id in medusa-config.ts. */
export const SHOP_PAYMENT_PROVIDER = "pp_stripe_connect"

export default ModuleProvider(Modules.PAYMENT, {
  services: [ShopPaymentProvider],
})
