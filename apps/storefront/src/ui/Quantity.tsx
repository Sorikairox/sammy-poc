import type { MenuItemResponse } from "@sammy/contracts";
import { quantityOf } from "../domain/basket";
import { AddToCartButton } from "./animations/AddToCart";
import { useBasket } from "./basket";

const round = "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full";

export function Quantity({ item }: { item: MenuItemResponse }) {
  const { basket, change } = useBasket();
  const quantity = quantityOf(basket, item.id);

  return (
    <div className="flex items-center">
      {quantity > 0 && (
        <>
          <button type="button" className={round} aria-label={`Remove one ${item.name}`} onClick={() => change(item, -1)}>
            <Sign />
          </button>
          <span key={quantity} className="bump w-7 text-center font-bold tabular-nums">
            {quantity}
          </span>
        </>
      )}
      <AddToCartButton
        label={`Add ${item.name}`}
        className={`${round} bg-primary text-on-primary`}
        onPress={() => change(item, 1)}
      >
        <Sign plus />
      </AddToCartButton>
    </div>
  );
}

function Sign({ plus = false }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d={plus ? "M8 2v12M2 8h12" : "M2 8h12"} />
    </svg>
  );
}
