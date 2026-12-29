import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const reduceMotion = (matches: boolean) => vi.stubGlobal("matchMedia", () => ({ matches }));
// Spares the tests the wait for the loading animation, except the one about it.
beforeEach(() => reduceMotion(true));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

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

it("plays the loading animation for three seconds on arrival, and not again", async () => {
  reduceMotion(false);
  vi.useFakeTimers();
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  open("kumo.localhost");
  await wait(100);
  expect(screen.getByText("メニューを読み込んでいます")).toBeTruthy();
  await wait(2800);
  expect(screen.queryByText("フラットホワイト")).toBeNull();
  await wait(200);
  expect(screen.getByText("フラットホワイト")).toBeTruthy();
  expect(screen.queryByText("メニューを読み込んでいます")).toBeNull();

  fireEvent.click(screen.getByRole("link", { name: "注文履歴" }));
  await wait(100);
  fireEvent.click(screen.getByRole("link", { name: "くも珈琲" }));
  expect(screen.getByText("フラットホワイト")).toBeTruthy();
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

it("says on the menu already that ordering is closed for today", async () => {
  const gateways = createInMemoryGateways("kumo.localhost");
  gateways.shop.pickupSlots = async () => [];
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GatewaysContext value={gateways}>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </GatewaysContext>
    </QueryClientProvider>,
  );
  await screen.findByText(/注文の受け付けを終了しています/);
  await screen.findByText("フラットホワイト");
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
