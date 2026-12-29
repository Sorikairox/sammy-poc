import { defineRouteConfig } from "@medusajs/admin-sdk"
import { House } from "@medusajs/icons"
import { Button, clx, Container, Heading, Select, StatusBadge, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { MuteButton } from "../../components/mute-button"
import { NextDayPickup } from "../../components/next-day-pickup"
import { StockPanel } from "../../components/stock-panel"
import { SOUND_NAMES, type SoundName, useChime } from "../../lib/chime"
import { sdk } from "../../lib/client"
import { useText } from "../../lib/text"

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

const OrderRow = ({ order, now }: { order: CounterOrder; now: number }) => {
  const { t, locale } = useText()
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" })
  const day = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    weekday: "short",
  })
  const buyer = { name: order.buyer_name }
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const move = useMutation({
    mutationFn: (to: "ready" | "collected") =>
      sdk.client.fetch(`/admin/orders/${order.id}/${to}`, { method: "POST" }),
    onSuccess: (_, to) => {
      toast.success(
        t(to === "ready" ? "counter.markedReady" : "counter.markedCollected", buyer)
      )
      // The dashboard's own key for its order pages.
      void queryClient.invalidateQueries({ queryKey: ["orders"] })
    },
    onError: (error) =>
      toast.error(
        // The browser's own message for a lost connection is always in English.
        error instanceof TypeError
          ? t("common.connectionError")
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
      title: t("counter.confirmTitle", buyer),
      description: order.items
        .map(({ name, quantity }) => t("common.item", { name, quantity }))
        .join(t("common.listSeparator")),
      confirmText: t("counter.confirm"),
      cancelText: t("counter.back"),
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
            {t("counter.late")}
          </Text>
        )}
      </div>
      <div className="min-w-48 flex-1">
        <div className="flex items-baseline gap-x-2">
          <Text size="large" leading="compact" weight="plus">
            {t("common.buyer", buyer)}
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
                {t("common.item", { name: item.name, quantity: item.quantity })}
              </Text>
            </li>
          ))}
        </ul>
      </div>
      <div className="ml-auto flex items-center gap-x-4">
        <StatusBadge color={!order.is_paid ? "grey" : order.is_ready ? "green" : "orange"}>
          {t(
            !order.is_paid
              ? "counter.unpaid"
              : order.is_ready
                ? "counter.toCollect"
                : "counter.toPrepare"
          )}
        </StatusBadge>
        <Button
          size="xlarge"
          className="w-36 whitespace-nowrap"
          variant={order.is_ready ? "secondary" : "primary"}
          disabled={!order.is_paid}
          isLoading={move.isPending}
          onClick={() => (order.is_ready ? collect() : move.mutate("ready"))}
        >
          {t(order.is_ready ? "counter.collected" : "counter.ready")}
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

const Orders = () => {
  const { t } = useText()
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
        <Heading level="h2">{t("counter.title")}</Heading>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {data && (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {t("counter.summary", {
                toPrepare,
                toCollect: orders.length - toPrepare,
              })}
            </Text>
          )}
          <div className="flex items-center gap-x-2">
            <MuteButton isOn={chime.isOn} onChange={chime.turn} />
            <Select
              size="small"
              value={chime.sound}
              disabled={!chime.isOn}
              onValueChange={(name) => chime.choose(name as SoundName)}
            >
              <Select.Trigger className="w-32" aria-label={t("counter.sound")}>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                {SOUND_NAMES.map((name) => (
                  <Select.Item key={name} value={name}>
                    {t(`counter.sounds.${name}`)}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
        </div>
      </div>
      {chime.isBlocked && (
        <output className="block px-6 py-4">
          <Text as="span" size="small" className="text-ui-fg-error">
            {t("counter.chimeBlocked")}
          </Text>
        </output>
      )}
      {isError && (
        <div role="alert" className="px-6 py-4">
          <Text size="small" className="text-ui-fg-error">
            {t("counter.loadError")}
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
              {isPending ? t("common.loading") : t("counter.empty")}
            </Text>
          </div>
        )
      )}
      <div className="px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          {t("counter.hint")}
        </Text>
      </div>
    </Container>
  )
}

/** What staff need while the shop is open, on one screen. The admin opens here. */
const DashboardPage = () => (
  <div className="grid items-start gap-3 xl:grid-cols-2">
    <div className="flex flex-col gap-3">
      <Orders />
      <NextDayPickup />
    </div>
    <StockPanel />
  </div>
)

// `migration-scripts/simplify-admin.ts` puts it first in the menu.
export const config = defineRouteConfig({
  label: "dashboard.title",
  translationNs: "shop",
  icon: House,
})

const Breadcrumb = () => useText().t("dashboard.title")

export const handle = { breadcrumb: () => <Breadcrumb /> }

export default DashboardPage
