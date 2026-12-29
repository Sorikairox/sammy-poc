import { Container, Heading, Text } from "@medusajs/ui"
import { Fragment } from "react"
import { useStock } from "../lib/stock"
import { useText } from "../lib/text"
import { StockRow } from "./stock-row"

/** Every product, in the menu's order: rows never move while someone presses them. */
export const StockPanel = () => {
  const { t } = useText()
  const { data, isPending, isError } = useStock()
  const items = data?.items ?? []
  const categories = [...new Set(items.map(({ category }) => category))]
  const soldOut = items.filter(({ stock }) => stock === 0).length

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <Heading level="h2">{t("stock.title")}</Heading>
        {soldOut > 0 && (
          <Text size="small" leading="compact" className="text-ui-fg-error">
            {t("stock.summary", { soldOut })}
          </Text>
        )}
      </div>
      {isError && (
        <div role="alert" className="px-6 py-4">
          <Text size="small" className="text-ui-fg-error">
            {t("stock.loadError")}
          </Text>
        </div>
      )}
      {categories.map((category) => (
        <Fragment key={category}>
          <Text
            size="small"
            leading="compact"
            weight="plus"
            className="bg-ui-bg-subtle text-ui-fg-subtle px-6 py-2"
          >
            {category}
          </Text>
          <ul className="divide-y">
            {items
              .filter((item) => item.category === category)
              .map((item) => (
                <StockRow key={item.id} item={item} />
              ))}
          </ul>
        </Fragment>
      ))}
      {!items.length && !isError && (
        <div className="px-6 py-10 text-center">
          <Text className="text-ui-fg-subtle">
            {isPending ? t("common.loading") : t("stock.empty")}
          </Text>
        </div>
      )}
    </Container>
  )
}
