import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect } from "react";
import { Link, Route, Routes } from "react-router";
import { GatewayError } from "../application/ports";
import { themeVariables } from "../domain/theme";
import { BasketProvider } from "./basket";
import { ShopContext, useGateways } from "./gateways";
import { CheckoutPage } from "./pages/CheckoutPage";
import { MenuPage } from "./pages/MenuPage";
import { OrderPage } from "./pages/OrderPage";
import { OrdersPage } from "./pages/OrdersPage";

export function App() {
  const gateways = useGateways();
  const { data: shop, isPending, isError, error } = useQuery({
    queryKey: ["shop"],
    queryFn: () => gateways.shop.get(),
    retry: (failures, reason) => failures < 3 && !(reason instanceof GatewayError),
  });

  useLayoutEffect(() => {
    if (!shop) return;
    document.title = `${shop.name}｜店頭受け取りの注文`;
    for (const [name, value] of Object.entries(themeVariables(shop.theme))) {
      document.documentElement.style.setProperty(name, value);
    }
  }, [shop]);

  if (isPending) return null;
  if (error instanceof GatewayError) return <Notice title="ただいまお休みしています">{error.message}</Notice>;
  if (isError) return <Notice title="お店に接続できません">通信環境をご確認のうえ、ページを再読み込みしてください。</Notice>;
  if (!shop) {
    return (
      <Notice title="お店が見つかりません">
        お店ごとにアドレスが異なります。リンクをもう一度ご確認ください。
        {import.meta.env.DEV && (
          <span className="mt-6 flex gap-6">
            {["kumo", "lumbre"].map((slug) => (
              <a key={slug} className="link" href={`//${slug}.localhost:${location.port}`}>
                {slug}.localhost
              </a>
            ))}
          </span>
        )}
      </Notice>
    );
  }

  return (
    <ShopContext value={shop}>
      <BasketProvider>
        <Routes>
          <Route path="/" element={<MenuPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderPage />} />
          <Route
            path="*"
            element={
              <Notice title="ページが見つかりません">
                <Link className="link" to="/">
                  メニューを見る
                </Link>
              </Notice>
            }
          />
        </Routes>
      </BasketProvider>
    </ShopContext>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="text-muted mt-3">{children}</p>
    </main>
  );
}
