import { useQuery } from "@tanstack/react-query";
import type { CSSProperties } from "react";
import { Link } from "react-router";
import { countOf, totalOf } from "../../domain/basket";
import { formatMoney } from "../../domain/format";
import { Ambient } from "../Ambient";
import { PageLoader } from "../animations/Loader";
import { useBasket } from "../basket";
import { useEnjoyedLoading } from "../enjoyLoading";
import { useGateways, useShop } from "../gateways";
import { Quantity } from "../Quantity";

export function MenuPage() {
  const shop = useShop();
  const gateways = useGateways();
  const { data, isPending, isError } = useQuery({ queryKey: ["menu"], queryFn: () => gateways.shop.menu() });
  // Told here already, not only once the basket is full.
  const slots = useQuery({ queryKey: ["pickup-slots"], queryFn: () => gateways.shop.pickupSlots() });
  const isLoading = useEnjoyedLoading(isPending) && !isError;
  const items = (!isLoading && data) || [];
  const categories = Map.groupBy(items, (item) => item.category);
  let order = 0;

  return (
    <>
      <header className="relative overflow-hidden">
        <Ambient scene={shop.theme.motion.ambient} />
        <div className="relative mx-auto max-w-3xl px-5 pt-3 pb-12">
          <nav className="flex justify-end">
            <Link className="link" to="/orders">
              注文履歴
            </Link>
          </nav>
          <h1 className="enter mt-14 text-5xl leading-tight font-extrabold text-balance sm:text-7xl">
            {shop.name}
          </h1>
          <p className="enter mt-5 text-xl" style={{ "--order": 2 } as CSSProperties}>
            {shop.tagline}
          </p>
          <p className="enter text-muted mt-1" style={{ "--order": 3 } as CSSProperties}>
            受け取り場所：{shop.pickupAddress}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-36">
        {slots.data?.length === 0 && (
          <output className="border-line bg-surface mb-8 block rounded-lg border px-4 py-3 font-semibold">
            ただいま注文の受け付けを終了しています。営業日にあらためてご注文ください。
          </output>
        )}
        {isLoading && <PageLoader label="メニューを読み込んでいます" />}
        {isError && <p role="alert">メニューを読み込めませんでした。ページを再読み込みしてください。</p>}
        {[...categories].map(([category, group]) => (
          <section key={category} className="border-text grid border-t-2 pt-4 pb-10 sm:grid-cols-[10rem_1fr]">
            <h2 className="mb-2 text-xl font-bold">{category}</h2>
            <ul>
              {group.map((item) => (
                <li
                  key={item.id}
                  className="enter border-line flex items-center gap-4 border-b py-4 first:pt-1 last:border-0"
                  style={{ "--order": 4 + order++ } as CSSProperties}
                >
                  <div className="min-w-0 flex-1">
                    <h3 className={`text-lg font-semibold ${item.soldOut ? "text-muted" : ""}`}>{item.name}</h3>
                    <p className="text-muted">{item.description}</p>
                  </div>
                  <span className={`tabular-nums ${item.soldOut ? "text-muted" : ""}`}>
                    {formatMoney(item.price, shop.currency)}
                  </span>
                  <Quantity item={item} />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {items.length > 0 && <p className="text-muted">価格はすべて税込です。</p>}
      </main>

      <BasketBar />
    </>
  );
}

function BasketBar() {
  const { currency } = useShop();
  const { basket } = useBasket();
  const count = countOf(basket);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <p className="sr-only" aria-live="polite">
        {count > 0 && `カートに${count}点、${formatMoney(totalOf(basket), currency)}`}
      </p>
      {count > 0 && (
        <Link className="button enter pointer-events-auto mx-auto flex min-h-14 max-w-3xl justify-between shadow-xl" to="/checkout">
          <span>受け取り時間を選ぶ</span>
          <span key={count} className="bump tabular-nums">
            {formatMoney(totalOf(basket), currency)}
          </span>
        </Link>
      )}
    </div>
  );
}
