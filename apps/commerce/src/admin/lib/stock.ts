import { toast } from "@medusajs/ui"
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { sdk } from "./client"
import { useText } from "./text"

export type StockItem = {
  id: string
  product_id: string
  name: string
  category: string
  /** How many are left to sell. */
  stock: number
  not_on_menu:
    | "price"
    | "tax"
    | "cost"
    | "commission"
    | "unpublished"
    | "sold-out"
    | null
}

type Update = { available: number } | { change: number }

const QUERY_KEY = ["stock"]
const REFRESH_MS = 10_000

/** Orders change it too, so it refreshes by itself, but not under someone's finger. */
export const useStock = () => {
  const isSaving = useIsMutating({ mutationKey: QUERY_KEY }) > 0
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => sdk.client.fetch<{ items: StockItem[] }>("/admin/stock"),
    refetchInterval: isSaving ? false : REFRESH_MS,
    refetchOnWindowFocus: true,
    retry: false,
    // As on the counter: staff must not trust an old count while offline.
    networkMode: "always",
  })
}

/** Shows the new count at once. The server's own count follows. */
export const useSetStock = (item: StockItem) => {
  const { t } = useText()
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: QUERY_KEY,
    mutationFn: (update: Update) =>
      sdk.client.fetch<{ stock: number }>(`/admin/stock/${item.id}`, {
        method: "POST",
        body: update,
      }),
    onMutate: async (update) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEY })
      queryClient.setQueryData<{ items: StockItem[] }>(
        QUERY_KEY,
        (data) =>
          data && {
            items: data.items.map((row) =>
              row.id === item.id
                ? {
                    ...row,
                    stock:
                      "available" in update
                        ? update.available
                        : Math.max(0, row.stock + update.change),
                  }
                : row
            ),
          }
      )
    },
    onError: (error) =>
      toast.error(
        // The browser's own message for a lost connection is always in English.
        error instanceof TypeError ? t("common.connectionError") : error.message
      ),
    networkMode: "always",
    // After the last press of several, or the count would jump back and forth.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: QUERY_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
        // The product's page says whether it is on the menu.
        void queryClient.invalidateQueries({ queryKey: ["product-commission"] })
      }
    },
  })
}
