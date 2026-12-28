import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { totalOf } from "../../domain/basket";
import { formatDay, formatMoney, formatTime } from "../../domain/format";
import { AccountForm } from "../AccountForm";
import { Loader, PageLoader } from "../animations/Loader";
import { useBasket } from "../basket";
import { messageFor, useGateways, useShop } from "../gateways";
import { OrderLines } from "../OrderLines";
import { PageLayout } from "../PageLayout";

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

  const place = useMutation({
    mutationFn: (pickup: string) =>
      gateways.orders.place({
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
      <PageLayout title="Your basket is empty">
        <Link className="button" to="/">
          See the menu
        </Link>
      </PageLayout>
    );
  }

  const total = totalOf(basket);
  return (
    <PageLayout title="When will you pick it up?">
      {slots.isPending && <PageLoader label="Loading pickup times" />}
      {slots.isError && <p role="alert">Pickup times didn't load. Reload the page to try again.</p>}
      {slots.data?.length === 0 && <p>{shop.name} isn't taking orders at the moment.</p>}
      {pickupAt && (
        <fieldset>
          <legend className="text-muted mb-4">
            {formatDay(pickupAt, shop.timeZone)}, at {shop.pickupAddress}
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
        <h2 className="mb-2 text-xl font-bold">Your order</h2>
        <OrderLines
          lines={basket.map(({ item, quantity }) => ({ id: item.id, name: item.name, quantity, price: item.price }))}
          total={total}
          currency={shop.currency}
        />
      </section>

      <section className="mt-8">
        {buyer.data ? (
          <>
            {place.isError && (
              <p role="alert" className="mb-4 font-semibold">
                {messageFor(place.error)}
              </p>
            )}
            <button
              type="button"
              className="button w-full"
              disabled={!pickupAt || place.isPending}
              onClick={() => pickupAt && place.mutate(pickupAt)}
            >
              {place.isPending ? (
                <Loader label="Placing your order" size="size-9" />
              ) : (
                `Place order, ${formatMoney(total, shop.currency)}`
              )}
            </button>
          </>
        ) : (
          buyer.isSuccess && (
            <>
              <h2 className="mb-4 text-xl font-bold">Who is it for?</h2>
              <AccountForm />
            </>
          )
        )}
      </section>
    </PageLayout>
  );
}
