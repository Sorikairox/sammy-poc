import { CARD_FEE_RATE_BPS } from "@sammy/commission"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { sdk } from "../../../lib/client"
import { formatRate } from "../../../lib/earnings"
import { useText } from "../../../lib/text"

type Status = "none" | "incomplete" | "ready"

const COLOR = { none: "grey", incomplete: "orange", ready: "green" } as const

const PaymentsPage = () => {
  const { t } = useText()
  const { data, isPending, isError } = useQuery({
    queryKey: ["payment-account"],
    queryFn: () => sdk.client.fetch<{ status: Status }>("/admin/payment-account"),
  })
  const onboard = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ url: string }>("/admin/payment-account/onboarding", {
        method: "POST",
      }),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: () => toast.error(t("payments.connectionError")),
  })
  const status = data?.status

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h1">{t("payments.title")}</Heading>
        {status && (
          <Badge size="2xsmall" color={COLOR[status]}>
            {t(`payments.status.${status}.label`)}
          </Badge>
        )}
      </div>
      <div className="flex flex-col items-start gap-y-4 px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          {isPending
            ? t("common.loading")
            : isError
              ? t("payments.loadError")
              : t(`payments.status.${data.status}.text`)}
        </Text>
        {status && (
          <Button
            size="small"
            variant={status === "ready" ? "secondary" : "primary"}
            isLoading={onboard.isPending}
            onClick={() =>
              status === "ready"
                ? window.open("https://dashboard.stripe.com", "_blank", "noopener")
                : onboard.mutate()
            }
          >
            {t(`payments.status.${status}.action`)}
          </Button>
        )}
      </div>
      <div className="px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          {t("payments.fees", { rate: formatRate(CARD_FEE_RATE_BPS) })}
        </Text>
        <Text size="small" className="text-ui-fg-subtle mt-2">
          {t("payments.refunds")}
        </Text>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "payments.title",
  translationNs: "shop",
})

export default PaymentsPage
