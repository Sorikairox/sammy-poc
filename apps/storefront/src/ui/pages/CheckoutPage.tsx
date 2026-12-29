import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { placeOrder } from "../../application/place-order";
import type { PaymentForm } from "../../application/ports";
import { totalOf } from "../../domain/basket";
import { formatDay, formatMoney, formatTime } from "../../domain/format";
import { AccountForm } from "../AccountForm";
import { Loader, PageLoader } from "../animations/Loader";
import { useBasket } from "../basket";
import { messageFor, useGateways, useShop } from "../gateways";
import { OrderLines } from "../OrderLines";
import { PageLayout } from "../PageLayout";
import { PaymentFields } from "../PaymentFields";

export function CheckoutPage() {
  const shop = useShop();
  const gateways = useGateways();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { basket, clear } = useBasket();
  const [chosen, setChosen] = useState<string>();
  // One id for this checkout: pressing the button twice can't order twice.
  const [requestId] = useState(() => crypto.randomUUID());

  const buyer = useQuery({ queryKey: ["buyer"], queryFn: () => gateways.account.current() });
  const slots = useQuery({ queryKey: ["pickup-slots"], queryFn: () => gateways.shop.pickupSlots() });
  const pickupAt = slots.data?.find((slot) => slot === chosen) ?? slots.data?.[0];

  const total = totalOf(basket);
  const payment = useQuery({
    queryKey: ["payment-form", total],
    queryFn: () => gateways.payments.open({ amount: total, currency: shop.currency, palette: shop.theme.palette }),
    enabled: Boolean(buyer.data) && total > 0,
    // One form per visit: reloading it would empty what the buyer has typed.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });

  const place = useMutation({
    mutationFn: ({ pickup, form }: { pickup: string; form: PaymentForm }) =>
      placeOrder(gateways.orders, form, {
        requestId,
        pickupAt: pickup,
        lines: basket.map(({ item, quantity }) => ({ itemId: item.id, quantity })),
      }),
    onSuccess: async (order) => {
      queryClient.setQueryData(["orders", order.id], order);
      await navigate(`/orders/${order.id}`, { replace: true });
      clear();
    },
    // The time may have passed, or the session ended, while the buyer was deciding.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ["pickup-slots"] });
      void queryClient.invalidateQueries({ queryKey: ["buyer"] });
    },
  });

  if (basket.length === 0) {
    return (
      <PageLayout title="カートは空です">
        <Link className="button" to="/">
          メニューを見る
        </Link>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="受け取り時間を選ぶ">
      {slots.isPending && <PageLoader label="受け取り時間を読み込んでいます" />}
      {slots.isError && <p role="alert">受け取り時間を読み込めませんでした。ページを再読み込みしてください。</p>}
      {slots.data?.length === 0 && <p>ただいま注文の受け付けを終了しています。営業日にあらためてご注文ください。</p>}
      {pickupAt && (
        <fieldset>
          <legend className="text-muted mb-4">
            {formatDay(pickupAt, shop.timeZone)}　{shop.pickupAddress}
          </legend>
          <div className="-mx-1 grid max-h-64 grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-4">
            {slots.data?.map((slot) => (
              <label
                key={slot}
                className="border-line has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-primary flex min-h-12 cursor-pointer items-center justify-center rounded-lg border tabular-nums has-checked:font-bold has-focus-visible:outline-3"
              >
                <input
                  className="sr-only"
                  type="radio"
                  name="pickup"
                  checked={slot === pickupAt}
                  onChange={() => setChosen(slot)}
                />
                {formatTime(slot, shop.timeZone)}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <section className="mt-12">
        <h2 className="mb-2 text-xl font-bold">ご注文内容</h2>
        <OrderLines
          lines={basket.map(({ item, quantity }) => ({ id: item.id, name: item.name, quantity, price: item.price }))}
          total={total}
          currency={shop.currency}
        />
      </section>

      <section className="mt-8">
        {buyer.data ? (
          <>
            <h2 className="mb-4 text-xl font-bold">お支払い</h2>
            {payment.isPending && <PageLoader label="お支払い方法を読み込んでいます" />}
            {payment.isError && (
              <p role="alert">お支払い方法を読み込めませんでした。ページを再読み込みしてください。</p>
            )}
            {payment.data === null && <p>{shop.name}は現在、オンラインでの注文を受け付けていません。</p>}
            {payment.data && <PaymentFields form={payment.data} />}
            {place.isError && (
              <p role="alert" className="mb-4 font-semibold">
                {messageFor(place.error)}
              </p>
            )}
            <button
              type="button"
              className="button w-full"
              disabled={!pickupAt || !payment.data || place.isPending}
              onClick={() => pickupAt && payment.data && place.mutate({ pickup: pickupAt, form: payment.data })}
            >
              {place.isPending ? (
                <Loader label="注文を送信しています" size="size-9" />
              ) : (
                `注文を確定する　${formatMoney(total, shop.currency)}`
              )}
            </button>
          </>
        ) : (
          buyer.isSuccess && (
            <>
              <h2 className="mb-4 text-xl font-bold">お客様情報</h2>
              <AccountForm />
            </>
          )
        )}
      </section>
    </PageLayout>
  );
}
