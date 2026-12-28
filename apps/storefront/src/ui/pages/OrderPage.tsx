import type { OrderStatus } from "@sammy/contracts";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { formatDay, formatTime } from "../../domain/format";
import { PageLoader } from "../animations/Loader";
import { useGateways, useShop } from "../gateways";
import { OrderLines } from "../OrderLines";
import { PageLayout } from "../PageLayout";

const STATUS: Record<OrderStatus, string> = {
  placed: "We have your order",
  preparing: "We're making it now",
  ready: "It's ready at the counter",
  collected: "Collected. Enjoy!",
  cancelled: "The shop cancelled this order",
};

export function OrderPage() {
  const { id = "" } = useParams();
  const shop = useShop();
  const gateways = useGateways();
  const { data: order, isPending } = useQuery({ queryKey: ["orders", id], queryFn: () => gateways.orders.get(id) });

  if (isPending) return <PageLoader label="Loading your order" />;
  if (!order) {
    return (
      <PageLayout title="We can't find this order">
        <Link className="link" to="/orders">
          See your orders
        </Link>
      </PageLayout>
    );
  }
  return (
    <PageLayout title={STATUS[order.status]}>
      <p className="text-muted">Pick up at</p>
      <p className="text-6xl font-extrabold tracking-tight tabular-nums">{formatTime(order.pickupAt, shop.timeZone)}</p>
      <p className="mt-2 mb-12">
        {formatDay(order.pickupAt, shop.timeZone)}, {shop.pickupAddress}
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
