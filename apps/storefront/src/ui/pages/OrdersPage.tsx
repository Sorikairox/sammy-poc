import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { formatDay, formatMoney, formatTime } from "../../domain/format";
import { AccountForm } from "../AccountForm";
import { PageLoader } from "../animations/Loader";
import { useGateways, useShop } from "../gateways";
import { PageLayout } from "../PageLayout";

export function OrdersPage() {
  const shop = useShop();
  const gateways = useGateways();
  const queryClient = useQueryClient();
  const buyer = useQuery({ queryKey: ["buyer"], queryFn: () => gateways.account.current() });
  const orders = useQuery({
    queryKey: ["orders", "list", buyer.data?.id],
    queryFn: () => gateways.orders.list(),
    enabled: Boolean(buyer.data),
  });
  const signOut = useMutation({
    mutationFn: () => gateways.account.signOut(),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["orders"] });
      queryClient.setQueryData(["buyer"], null);
    },
  });

  if (buyer.isPending) return <PageLoader label="注文履歴を読み込んでいます" />;
  if (!buyer.data) {
    return (
      <PageLayout title="注文履歴を見るにはログインしてください">
        <AccountForm />
      </PageLayout>
    );
  }
  return (
    <PageLayout title="注文履歴">
      {orders.isPending && <PageLoader label="注文履歴を読み込んでいます" />}
      {orders.isError && <p role="alert">注文履歴を読み込めませんでした。ページを再読み込みしてください。</p>}
      {orders.data?.length === 0 && <p>{shop.name}でのご注文はまだありません。</p>}
      <ul>
        {orders.data?.map((order) => (
          <li key={order.id} className="border-line border-b">
            <Link className="flex min-h-16 items-center justify-between gap-4 py-3" to={`/orders/${order.id}`}>
              <span>
                {formatDay(order.pickupAt, shop.timeZone)} {formatTime(order.pickupAt, shop.timeZone)}
              </span>
              <span className="tabular-nums">{formatMoney(order.total, order.currency)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-muted mt-10">
        {buyer.data.email} でログイン中{" "}
        <button type="button" className="link" onClick={() => signOut.mutate()}>
          ログアウト
        </button>
      </p>
    </PageLayout>
  );
}
