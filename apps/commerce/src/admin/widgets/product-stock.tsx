import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading } from "@medusajs/ui"
import { StockRow } from "../components/stock-row"
import { useStock } from "../lib/stock"
import { useText } from "../lib/text"

/** The same buttons as on the dashboard: a new product starts with none. */
const ProductStockWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const { t } = useText()
  const { data } = useStock()
  const items = data?.items.filter((item) => item.product_id === product.id)
  if (!items?.length) {
    return null
  }
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">{t("stock.title")}</Heading>
      </div>
      <ul className="divide-y">
        {items.map((item) => (
          <StockRow key={item.id} item={item} />
        ))}
      </ul>
    </Container>
  )
}

// `migration-scripts/simplify-admin.ts` places it by this id.
export const config = defineWidgetConfig({ id: "product-stock", zone: "product.details" })

export default ProductStockWidget
