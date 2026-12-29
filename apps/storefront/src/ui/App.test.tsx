import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { GatewayError } from "../application/ports";
import { createInMemoryGateways, withLatency } from "../adapters/in-memory/in-memory-gateways";
import { App } from "./App";
import { GatewaysContext } from "./gateways";

function open(hostname: string, latency = 0) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GatewaysContext value={withLatency(createInMemoryGateways(hostname), latency)}>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </GatewaysContext>
    </QueryClientProvider>,
  );
}

const theme = (name: string) => document.documentElement.style.getPropertyValue(name);

afterEach(cleanup);

it("gives each shop its own menu, colors and animations", async () => {
  open("kumo.localhost");
  await screen.findByText("フラットホワイト");
  expect(theme("--shop-primary")).toBe("#2f4d6b");
  expect(theme("--shop-entrance")).toBe("entrance-rise");
  cleanup();

  open("lumbre.localhost");
  await screen.findByText("アルパストール");
  expect(screen.queryByText("フラットホワイト")).toBeNull();
  expect(theme("--shop-primary")).toBe("#ff7a3d");
  expect(theme("--shop-entrance")).toBe("entrance-pop");
});

it.each([
  ["kumo", "loader-cup", "press-splash"],
  ["lumbre", "loader-flame", "press-sparks"],
])("plays the loading and add-to-cart animations %s chose", async (slug, loader, press) => {
  const { container } = open(`${slug}.localhost`, 30);
  expect((await screen.findByText("メニューを読み込んでいます")).parentElement?.classList).toContain(loader);

  const [add] = await screen.findAllByRole("button", { name: /を追加$/ });
  expect(container.querySelector(`.${press}`)).toBeNull();
  fireEvent.click(add);
  expect(container.querySelector(`.${press}`)).not.toBeNull();
});

it("says so when the address belongs to no shop", async () => {
  open("nobody.localhost");
  await screen.findByRole("heading", { name: "お店が見つかりません" });
});

it("passes on that a shop is closed", async () => {
  const gateways = createInMemoryGateways("kumo.localhost");
  gateways.shop.get = () => Promise.reject(new GatewayError("休止しています"));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GatewaysContext value={gateways}>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </GatewaysContext>
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "ただいまお休みしています" });
  await screen.findByText("休止しています");
});

it("takes an order from the menu to the confirmation", async () => {
  open("lumbre.localhost");
  const add = await screen.findByRole("button", { name: "アルパストールを追加" });
  fireEvent.click(add);
  fireEvent.click(add);
  fireEvent.click(screen.getByRole("link", { name: /受け取り時間を選ぶ/ }));

  fireEvent.change(await screen.findByLabelText(/^お名前/), { target: { value: "Ren" } });
  fireEvent.change(screen.getByLabelText("メールアドレス"), { target: { value: "ren@example.com" } });
  fireEvent.change(screen.getByLabelText(/^パスワード/), { target: { value: "correct horse" } });
  fireEvent.click(screen.getByRole("button", { name: "アカウントを作成" }));

  const order = await screen.findByRole<HTMLButtonElement>("button", { name: /注文を確定する.*¥960/ });
  // Once the payment form is there.
  await waitFor(() => expect(order.disabled).toBe(false));
  fireEvent.click(order);
  await screen.findByRole("heading", { name: "ご注文を受け付けました" });
  expect(screen.getByText("アルパストール")).toBeTruthy();
});
