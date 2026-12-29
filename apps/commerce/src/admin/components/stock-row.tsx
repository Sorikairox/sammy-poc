import { Minus, Plus } from "@medusajs/icons"
import { Button, clx, IconButton, Input, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { parseNumber } from "../lib/number"
import { type StockItem, useSetStock } from "../lib/stock"
import { useText } from "../lib/text"

const MOST = 99_999

/** One press for one more, one fewer, or none left. The number can be typed over. */
export const StockRow = ({ item }: { item: StockItem }) => {
  const { t } = useText()
  const save = useSetStock(item)
  /** What is being typed, or `null`. */
  const [draft, setDraft] = useState<string | null>(null)
  const isSoldOut = item.stock === 0
  const problem = item.not_on_menu === "sold-out" ? null : item.not_on_menu

  const commit = () => {
    const typed = draft === null ? null : parseNumber(draft)
    setDraft(null)
    if (typed !== null && Math.round(typed) !== item.stock) {
      save.mutate({ available: Math.min(MOST, Math.round(typed)) })
    }
  }

  const sellOut = () => {
    const before = item.stock
    save.mutate({ available: 0 })
    toast.success(t("stock.markedSoldOut", { name: item.name }), {
      action: {
        label: t("stock.undo"),
        altText: t("stock.undo"),
        onClick: () => save.mutate({ available: before }),
      },
    })
  }

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-2 px-4 py-3 sm:gap-x-4 sm:px-6">
      <div className="w-full sm:w-auto sm:min-w-32 sm:flex-1">
        <Text weight="plus" className={clx(isSoldOut && "text-ui-fg-muted")}>
          {item.name}
        </Text>
        {problem && (
          <Link
            to={`/products/${item.product_id}`}
            className="txt-compact-small text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
          >
            {t("product.hidden", { reason: t(`product.notOnMenu.${problem}`) })}
          </Link>
        )}
      </div>
      <div className="flex items-center gap-x-2">
        <IconButton
          size="xlarge"
          aria-label={t("stock.less", { name: item.name })}
          disabled={isSoldOut}
          onClick={() => save.mutate({ change: -1 })}
        >
          <Minus />
        </IconButton>
        <Input
          className={clx(
            "h-10 w-16 text-center text-base tabular-nums",
            isSoldOut && "text-ui-fg-error"
          )}
          inputMode="numeric"
          aria-label={t("stock.left", { name: item.name })}
          value={draft ?? String(item.stock)}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            // Not the Enter that ends typing in Japanese.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.currentTarget.blur()
            }
          }}
        />
        <IconButton
          size="xlarge"
          aria-label={t("stock.more", { name: item.name })}
          disabled={item.stock >= MOST}
          onClick={() => save.mutate({ change: 1 })}
        >
          <Plus />
        </IconButton>
      </div>
      <Button
        size="large"
        variant="secondary"
        className="h-11 w-28 whitespace-nowrap px-1"
        disabled={isSoldOut}
        onClick={sellOut}
      >
        {t(isSoldOut ? "stock.soldOut" : "stock.sellOut")}
      </Button>
    </li>
  )
}
