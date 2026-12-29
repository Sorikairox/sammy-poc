import type { OrderStatus } from "@sammy/contracts";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { formatDay, formatTime } from "../../domain/format";
import { PageLoader } from "../animations/Loader";
import { useGateways, useShop } from "../gateways";
import { OrderLines } from "../OrderLines";
import { PageLayout } from "../PageLayout";

const STATUS: Record<OrderStatus, string> = {
  placed: "ご注文を受け付けました",
  preparing: "ただいまお作りしています",
  ready: "ご用意ができました",
  collected: "お受け取り済みです",
  cancelled: "この注文はキャンセルされました",
};

export function OrderPage() {
  const { id = "" } = useParams();
  const shop = useShop();
  const gateways = useGateways();
  const { data: order, isPending } = useQuery({ queryKey: ["orders", id], queryFn: () => gateways.orders.get(id) });

  if (isPending) return <PageLoader label="注文を読み込んでいます" />;
  if (!order) {
    return (
      <PageLayout title="注文が見つかりません">
        <Link className="link" to="/orders">
          注文履歴を見る
        </Link>
      </PageLayout>
    );
  }
  return (
    <PageLayout title={STATUS[order.status]}>
      {order.status === "cancelled" && (
        <p className="mb-8">お支払いは全額返金されます。反映までの日数は、カード会社によって異なります。</p>
      )}
      <p className="text-muted">受け取り時間</p>
      <p className="text-6xl font-extrabold tracking-tight tabular-nums">{formatTime(order.pickupAt, shop.timeZone)}</p>
      <p className="mt-2 mb-12">
        {formatDay(order.pickupAt, shop.timeZone)}　{shop.pickupAddress}
      </p>
      <OrderLines
        lines={order.lines.map((line) => ({
          id: line.itemId,
          name: line.name,
          quantity: line.quantity,
          price: line.unitPrice,
        }))}
        total={order.total}
        currency={order.currency}
      />
    </PageLayout>
  );
}
