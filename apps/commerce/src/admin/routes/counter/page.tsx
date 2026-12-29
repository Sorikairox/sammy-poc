import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, clx, Container, Heading, Label, StatusBadge, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { useChime } from "../../lib/chime"
import { sdk } from "../../lib/client"

type CounterOrder = {
  id: string
  display_id: number
  buyer_name: string
  pickup_at: string
  is_paid: boolean
  is_ready: boolean
  items: { name: string; quantity: number }[]
}

const QUERY_KEY = ["counter"]
const REFRESH_MS = 10_000

const time = new Intl.DateTimeFormat("ja-JP", { hour: "2-digit", minute: "2-digit" })
const day = new Intl.DateTimeFormat("ja-JP", {
  month: "short",
  day: "numeric",
  weekday: "short",
})

const OrderRow = ({ order, now }: { order: CounterOrder; now: number }) => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const move = useMutation({
    mutationFn: (to: "ready" | "collected") =>
      sdk.client.fetch(`/admin/orders/${order.id}/${to}`, { method: "POST" }),
    onSuccess: (_, to) => {
      toast.success(
        `${order.buyer_name} 様：${to === "ready" ? "準備完了" : "受け取り済み"}にしました`
      )
      // The dashboard's own key for its order pages.
      void queryClient.invalidateQueries({ queryKey: ["orders"] })
    },
    onError: (error) =>
      toast.error(
        // The browser's own message for a lost connection is in English.
        error instanceof TypeError
          ? "通信できませんでした。もう一度お試しください。"
          : error.message
      ),
    networkMode: "always",
    // Awaited, so that the button can't be pressed again. After an error too:
    // someone else may have changed the order.
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  })

  const pickupAt = new Date(order.pickup_at)
  const isToday = day.format(pickupAt) === day.format(now)
  const isLate = !order.is_ready && pickupAt.getTime() < now

  // Medusa can't take this one back, and the order leaves the screen.
  const collect = async () => {
    const isSure = await prompt({
      title: `${order.buyer_name} 様にお渡ししましたか？`,
      description: order.items.map((item) => `${item.name} × ${item.quantity}`).join("、"),
      confirmText: "受け取り済みにする",
      cancelText: "戻る",
      variant: "confirmation",
    })
    if (isSure) {
      move.mutate("collected")
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
      <div className="w-24 shrink-0">
        <Text
          size="xlarge"
          leading="compact"
          weight="plus"
          className={clx("tabular-nums", isLate && "text-ui-fg-error")}
        >
          {time.format(pickupAt)}
        </Text>
        {!isToday && (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {day.format(pickupAt)}
          </Text>
        )}
        {isLate && (
          <Text size="small" leading="compact" className="text-ui-fg-error">
            時間超過
          </Text>
        )}
      </div>
      <div className="min-w-48 flex-1">
        <div className="flex items-baseline gap-x-2">
          <Text size="large" leading="compact" weight="plus">
            {order.buyer_name} 様
          </Text>
          <Link
            to={`/orders/${order.id}`}
            className="txt-compact-small text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
          >
            #{order.display_id}
          </Link>
        </div>
        <ul className="mt-1">
          {order.items.map((item, index) => (
            <li key={index}>
              <Text>
                {item.name} × {item.quantity}
              </Text>
            </li>
          ))}
        </ul>
      </div>
      <div className="ml-auto flex items-center gap-x-4">
        <StatusBadge color={!order.is_paid ? "grey" : order.is_ready ? "green" : "orange"}>
          {!order.is_paid ? "支払い確認中" : order.is_ready ? "受け取り待ち" : "準備待ち"}
        </StatusBadge>
        <Button
          size="xlarge"
          className="w-36 whitespace-nowrap"
          variant={order.is_ready ? "secondary" : "primary"}
          disabled={!order.is_paid}
          isLoading={move.isPending}
          onClick={() => (order.is_ready ? collect() : move.mutate("ready"))}
        >
          {order.is_ready ? "受け取り済み" : "準備完了"}
        </Button>
      </div>
    </li>
  )
}

/** Rings for orders that got paid since the screen was opened, not for those already there. */
const useNewOrderChime = (orders: CounterOrder[] | undefined) => {
  const chime = useChime()
  const { play } = chime
  const known = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!orders) {
      return
    }
    const paid = orders.filter((order) => order.is_paid).map(({ id }) => id)
    if (known.current && paid.some((id) => !known.current?.has(id))) {
      play()
    }
    known.current = new Set([...(known.current ?? []), ...paid])
  }, [orders, play])

  return chime
}

const CounterPage = () => {
  const { data, isPending, isError, dataUpdatedAt } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => sdk.client.fetch<{ orders: CounterOrder[] }>("/admin/counter"),
    refetchInterval: REFRESH_MS,
    // Staff may have another tab open, and still need to hear new orders.
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    retry: false,
    // By default, both wait silently while offline: staff would trust an old
    // list, and a press would only count once the connection is back.
    networkMode: "always",
  })
  const chime = useNewOrderChime(data?.orders)
  const orders = data?.orders ?? []
  const toPrepare = orders.filter((order) => !order.is_ready).length

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-4">
        <Heading level="h1">受け取りカウンター</Heading>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {data && (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              準備待ち {toPrepare}件・受け取り待ち {orders.length - toPrepare}件
            </Text>
          )}
          <div className="flex items-center gap-x-2">
            <Switch id="chime" checked={chime.isOn} onCheckedChange={chime.turn} />
            <Label htmlFor="chime" size="small">
              新しい注文の通知音
            </Label>
          </div>
        </div>
      </div>
      {chime.isBlocked && (
        <output className="block px-6 py-4">
          <Text as="span" size="small" className="text-ui-fg-error">
            まだ通知音を鳴らせません。画面を一度タップしてください。
          </Text>
        </output>
      )}
      {isError && (
        <div role="alert" className="px-6 py-4">
          <Text size="small" className="text-ui-fg-error">
            最新の注文を取得できません。通信状況を確認してください。自動で再接続します。
          </Text>
        </div>
      )}
      {orders.length > 0 ? (
        <ul className="divide-y">
          {orders.map((order) => (
            <OrderRow key={order.id} order={order} now={dataUpdatedAt} />
          ))}
        </ul>
      ) : (
        !isError && (
          <div className="px-6 py-10 text-center">
            <Text className="text-ui-fg-subtle">
              {isPending ? "読み込み中" : "お渡しする注文はありません。"}
            </Text>
          </div>
        )
      )}
      <div className="px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          受け取り時間の早い順です。新しい注文は自動で表示されます。受け取り時間から7日を過ぎた注文は、注文一覧で確認してください。
        </Text>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "受け取りカウンター", nested: "/orders" })

export const handle = { breadcrumb: () => "受け取りカウンター" }

export default CounterPage
