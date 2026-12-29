import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { placeOrder } from "../../application/place-order";
import type { PaymentForm } from "../../application/ports";
import { totalOf } from "../../domain/basket";
import { formatDay, formatMoney, formatTime } from "../../domain/format";
import { AccountForm } from "../AccountForm";
import { Loader, PageLoader } from "../animations/Loader";
import { useBasket } from "../basket";
import { PickupTimes } from "../checkout/PickupTimes";
import { StepActions, StepLayout } from "../checkout/StepLayout";
import { messageFor, useGateways, useShop } from "../gateways";
import { OrderLines } from "../OrderLines";
import { PageLayout } from "../PageLayout";
import { PaymentFields } from "../PaymentFields";

const TITLES = {
  pickup: "受け取り日時",
  account: "お客様情報",
  card: "お支払い",
  confirm: "ご注文の確認",
};
type Step = keyof typeof TITLES;

export function CheckoutPage() {
  const shop = useShop();
  const gateways = useGateways();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { basket, clear } = useBasket();
  // In the address, so that the phone's own back button goes back one step.
  const [params, setParams] = useSearchParams();

  const [preselected, setPreselected] = useState<string>();
  const [chosen, setChosen] = useState<string>();
  const [isCardComplete, setCardComplete] = useState(false);
  // One id for this checkout: pressing the button twice can't order twice.
  const [requestId] = useState(() => crypto.randomUUID());

  const buyer = useQuery({ queryKey: ["buyer"], queryFn: () => gateways.account.current() });
  const slots = useQuery({ queryKey: ["pickup-slots"], queryFn: () => gateways.shop.pickupSlots() });

  const total = totalOf(basket);
  const payment = useQuery({
    queryKey: ["payment-form", total],
    queryFn: () => gateways.payments.open({ amount: total, currency: shop.currency, palette: shop.theme.palette }),
    enabled: Boolean(buyer.data) && total > 0,
    // One form per visit: reloading it would empty what the buyer has typed.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });

  const checkCard = useMutation({
    mutationFn: (form: PaymentForm) => form.check(),
    onSuccess: () => {
      setCardComplete(true);
      goTo("confirm");
    },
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
    // The time may have passed, an item sold out or the session ended, while the buyer was deciding.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ["menu"] });
      void queryClient.invalidateQueries({ queryKey: ["pickup-slots"] });
      void queryClient.invalidateQueries({ queryKey: ["buyer"] });
    },
  });

  const goTo = (step: Step) => {
    // What went wrong last time no longer holds once something is changed.
    place.reset();
    setParams({ step });
  };

  // Never replaced by another time on the quiet: the buyer chooses again.
  const isTimeGone = Boolean(chosen && slots.data && !slots.data.includes(chosen));

  /** The step in the address, or the first one before it that isn't done. */
  const stepToShow = (): Step => {
    if (place.isPending) return "confirm";
    const wanted = params.get("step");
    if (!chosen || isTimeGone || !wanted || wanted === "pickup") return "pickup";
    if (!buyer.data) return "account";
    return wanted === "confirm" && isCardComplete ? "confirm" : "card";
  };
  const step = stepToShow();

  // Counted for the whole visit once needed, or the steps would change on the way.
  const [needsAccount, setNeedsAccount] = useState(false);
  if (buyer.data === null && !needsAccount) setNeedsAccount(true);
  // Stripe's fields can't measure themselves while hidden, so they wait for their step.
  const [isCardOpen, setCardOpen] = useState(false);
  if (step === "card" && !isCardOpen) setCardOpen(true);

  if (basket.length === 0) {
    return (
      <PageLayout title="カートは空です">
        <Link className="button" to="/">
          メニューを見る
        </Link>
      </PageLayout>
    );
  }

  const steps: Step[] = needsAccount ? ["pickup", "account", "card", "confirm"] : ["pickup", "card", "confirm"];
  const back = (
    <button type="button" className="link" disabled={place.isPending} onClick={() => navigate(-1)}>
      戻る
    </button>
  );
  const pickupAt = slots.data?.find((slot) => slot === preselected) ?? slots.data?.[0];

  return (
    <StepLayout title={TITLES[step]} number={steps.indexOf(step) + 1} count={steps.length}>
      {step === "pickup" && (
        <div className="flex flex-1 flex-col">
          {isTimeGone && (
            <p role="alert" className="mb-4 font-semibold">
              お選びの時間は受け付けを終了しました。別の時間をお選びください。
            </p>
          )}
          {slots.isPending && <PageLoader label="受け取り時間を読み込んでいます" />}
          {slots.isError && <p role="alert">受け取り時間を読み込めませんでした。ページを再読み込みしてください。</p>}
          {slots.data?.length === 0 && (
            <p>ただいま注文の受け付けを終了しています。営業日にあらためてご注文ください。</p>
          )}
          {slots.data && pickupAt && <PickupTimes slots={slots.data} value={pickupAt} onChange={setPreselected} />}
          <StepActions
            back={
              <Link className="link" to="/">
                メニュー
              </Link>
            }
          >
            <button
              type="button"
              className="button"
              disabled={!pickupAt || buyer.isPending}
              onClick={() => {
                setChosen(pickupAt);
                // Straight back to where it was changed from.
                goTo(isCardComplete ? "confirm" : buyer.data ? "card" : "account");
              }}
            >
              次へ
            </button>
          </StepActions>
        </div>
      )}

      {step === "account" && <AccountForm back={back} />}

      {/* Stays on the page while confirming: that is when the card is read. */}
      <div className="flex flex-1 flex-col" hidden={step !== "card"}>
        {payment.isPending && <PageLoader label="お支払い方法を読み込んでいます" />}
        {payment.isError && <p role="alert">お支払い方法を読み込めませんでした。ページを再読み込みしてください。</p>}
        {payment.data === null && <p>{shop.name}は現在、オンラインでの注文を受け付けていません。</p>}
        {payment.data && isCardOpen && <PaymentFields form={payment.data} />}
        {checkCard.isError && <Problem>{messageFor(checkCard.error)}</Problem>}
        <StepActions back={back}>
          <button
            type="button"
            className="button"
            disabled={!payment.data || checkCard.isPending}
            onClick={() => payment.data && checkCard.mutate(payment.data)}
          >
            {checkCard.isPending ? <Loader label="お支払い情報を確認しています" size="size-9" /> : "次へ"}
          </button>
        </StepActions>
      </div>

      {step === "confirm" && chosen && (
        <div className="flex flex-1 flex-col">
          <dl>
            <Detail label="受け取り" onChange={() => goTo("pickup")} isLocked={place.isPending}>
              <span className="font-bold">
                {formatDay(chosen, shop.timeZone)} {formatTime(chosen, shop.timeZone)}
              </span>
              <br />
              {shop.pickupAddress}
            </Detail>
            <Detail label="お名前">{buyer.data?.name}</Detail>
            <Detail label="お支払い" onChange={() => goTo("card")} isLocked={place.isPending}>
              カード
            </Detail>
          </dl>
          <OrderLines
            lines={basket.map(({ item, quantity }) => ({ id: item.id, name: item.name, quantity, price: item.price }))}
            total={total}
            currency={shop.currency}
          />
          {place.isError && <Problem>{messageFor(place.error)}</Problem>}
          <StepActions back={back}>
            <button
              type="button"
              className="button"
              disabled={!payment.data || place.isPending}
              onClick={() => payment.data && place.mutate({ pickup: chosen, form: payment.data })}
            >
              {place.isPending ? <Loader label="注文を送信しています" size="size-9" /> : `注文を確定する　${formatMoney(total, shop.currency)}`}
            </button>
          </StepActions>
        </div>
      )}
    </StepLayout>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mb-4 font-semibold">
      {children}
    </p>
  );
}

interface DetailProps {
  label: string;
  children: ReactNode;
  onChange?(): void;
  isLocked?: boolean;
}

function Detail({ label, children, onChange, isLocked }: DetailProps) {
  return (
    <div className="border-line flex items-center gap-4 border-b py-2">
      <dt className="text-muted w-20 shrink-0">{label}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
      {onChange && (
        <dd>
          <button type="button" className="link" disabled={isLocked} aria-label={`${label}を変更`} onClick={onChange}>
            変更
          </button>
        </dd>
      )}
    </div>
  );
}
