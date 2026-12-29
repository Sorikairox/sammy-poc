import { Container, Heading, Label, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../lib/client"
import { useText } from "../lib/text"

type PickupSettings = { next_day_pickup: boolean }

const QUERY_KEY = ["pickup-settings"]

/** Whether buyers can still order after closing time, for the next open day. */
export const NextDayPickup = () => {
  const { t } = useText()
  const queryClient = useQueryClient()
  const { data, isError } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => sdk.client.fetch<PickupSettings>("/admin/pickup-settings"),
  })
  const save = useMutation({
    mutationFn: (next_day_pickup: boolean) =>
      sdk.client.fetch<PickupSettings>("/admin/pickup-settings", {
        method: "POST",
        body: { next_day_pickup },
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(QUERY_KEY, saved)
      toast.success(t(saved.next_day_pickup ? "nextDay.turnedOn" : "nextDay.turnedOff"))
    },
    onError: () => toast.error(t("common.connectionError")),
    networkMode: "always",
  })
  // Shows the choice at once. After an error, it goes back by itself.
  const isOn = save.isPending ? save.variables : data?.next_day_pickup

  return (
    <Container className="p-0">
      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <div>
          <Heading level="h2">
            <Label htmlFor="next-day-pickup" className="text-inherit [font:inherit]">
              {t("nextDay.title")}
            </Label>
          </Heading>
          <Text size="small" className={isError ? "text-ui-fg-error mt-1" : "text-ui-fg-subtle mt-1"}>
            {isError
              ? t("nextDay.loadError")
              : isOn === undefined
                ? t("common.loading")
                : t(isOn ? "nextDay.on" : "nextDay.off")}
          </Text>
        </div>
        <Switch
          id="next-day-pickup"
          checked={isOn ?? false}
          disabled={!data || save.isPending}
          onCheckedChange={(checked) => save.mutate(checked)}
        />
      </div>
    </Container>
  )
}
