import { MedusaService } from "@medusajs/framework/utils"
import PickupOrder from "./models/pickup-order"
import ProductCommission from "./models/product-commission"
import VariantCost from "./models/variant-cost"

class PlatformModuleService extends MedusaService({
  PickupOrder,
  ProductCommission,
  VariantCost,
}) {}

export default PlatformModuleService
