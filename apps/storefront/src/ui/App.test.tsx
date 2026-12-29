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

it("shows sold-out items without a way to add them, only to take them out", async () => {
  const gateways = createInMemoryGateways("kumo.localhost");
  const menu = await gateways.shop.menu();
  gateways.shop.menu = async () => menu.map((item) => ({ ...item, soldOut: false }));
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <GatewaysContext value={gateways}>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </GatewaysContext>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "ほうじ茶ラテを追加" }));

  gateways.shop.menu = async () => menu.map((item) => ({ ...item, soldOut: item.id === "hojicha-latte" }));
  await act(() => client.invalidateQueries({ queryKey: ["menu"] }));
  await screen.findByText("売り切れ");
  expect(screen.getByText("ほうじ茶ラテ")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "ほうじ茶ラテを追加" })).toBeNull();
  expect(screen.getByRole("button", { name: "フラットホワイトを追加" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "ほうじ茶ラテを1つ減らす" }));
  expect(screen.queryByRole("link", { name: /受け取り時間を選ぶ/ })).toBeNull();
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

/** Puts one item in the basket and opens the checkout. */
async function checkOut(gateways = createInMemoryGateways("lumbre.localhost")) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GatewaysContext value={gateways}>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </GatewaysContext>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "アルパストールを追加" }));
  fireEvent.click(screen.getByRole("link", { name: /受け取り時間を選ぶ/ }));
  await screen.findByRole("heading", { name: "受け取り日時" });
  await screen.findByRole("group", { name: "受け取り時間" });
  return gateways;
}
const heading = (name: string) => screen.findByRole("heading", { name });
async function press(name: string | RegExp) {
  const button = await screen.findByRole<HTMLButtonElement>("button", { name });
  await waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.click(button);
}
async function signUp() {
  fireEvent.change(await screen.findByLabelText(/^お名前/), { target: { value: "Ren" } });
  fireEvent.change(screen.getByLabelText("メールアドレス"), { target: { value: "ren@example.com" } });
  fireEvent.change(screen.getByLabelText(/^パスワード/), { target: { value: "correct horse" } });
  await press("アカウントを作成");
}
const ren = { name: "Ren", email: "ren@example.com", password: "correct horse" };

it("takes an order in four steps from a new buyer", async () => {
  await checkOut();
  expect(screen.getByText("1 / 4", { exact: false })).toBeTruthy();
  const times = screen.getAllByRole<HTMLInputElement>("radio").filter((radio) => radio.name === "pickup");
  const last = times[times.length - 1];
  fireEvent.click(last);
  const time = last.closest("label")?.textContent ?? "";
  await press("次へ");

  await heading("お客様情報");
  await signUp();
  await heading("お支払い");
  expect(screen.getByText("3 / 4", { exact: false })).toBeTruthy();
  await press("次へ");

  await heading("ご注文の確認");
  expect(screen.getByText(new RegExp(`${time}$`))).toBeTruthy();
  expect(screen.getByText("Ren")).toBeTruthy();
  expect(screen.getByText("アルパストール")).toBeTruthy();
  await press(/注文を確定する.*¥480/);
  await heading("ご注文を受け付けました");
});

it("skips the buyer's details when they are signed in, and goes back step by step", async () => {
  const gateways = createInMemoryGateways("lumbre.localhost");
  await gateways.account.signUp(ren);
  await checkOut(gateways);
  expect(screen.getByText("1 / 3", { exact: false })).toBeTruthy();
  await press("次へ");
  await heading("お支払い");
  await press("次へ");
  await heading("ご注文の確認");

  // Changing the time leads straight back.
  await press("受け取りを変更");
  await heading("受け取り日時");
  await press("次へ");
  await heading("ご注文の確認");
  await press("お支払いを変更");
  await heading("お支払い");
  await press("戻る");
  await heading("ご注文の確認");
});

it("stays on the card until it is complete, and keeps the form for the order", async () => {
  const gateways = createInMemoryGateways("lumbre.localhost");
  await gateways.account.signUp(ren);
  const form = {
    mount: vi.fn(),
    unmount: vi.fn(),
    check: vi.fn().mockRejectedValueOnce(new GatewayError("カード番号が不完全です")).mockResolvedValue(undefined),
    tokenize: vi.fn(async () => {
      // Stripe reads the card from its fields.
      expect(form.unmount).not.toHaveBeenCalled();
      return "token";
    }),
    authenticate: vi.fn(),
  };
  gateways.payments.open = async () => form;
  await checkOut(gateways);
  expect(form.mount).not.toHaveBeenCalled();
  await press("次へ");
  await heading("お支払い");
  await press("次へ");
  await screen.findByText("カード番号が不完全です");
  await press("次へ");
  await press(/注文を確定する.*¥480/);
  await heading("ご注文を受け付けました");
  expect(form.tokenize).toHaveBeenCalledTimes(1);
});

it("asks for another time when the chosen one is gone, instead of taking the next", async () => {
  const gateways = createInMemoryGateways("lumbre.localhost");
  await gateways.account.signUp(ren);
  const slots = await gateways.shop.pickupSlots();
  gateways.shop.pickupSlots = async () => slots;
  await checkOut(gateways);
  await press("次へ");
  await press("次へ");
  await heading("ご注文の確認");

  gateways.shop.pickupSlots = async () => slots.slice(1);
  const place = gateways.orders.place;
  gateways.orders.place = () => Promise.reject(new GatewayError("この受け取り時間は選べなくなりました"));
  await press(/注文を確定する.*¥480/);
  await screen.findByText(/お選びの時間は受け付けを終了しました/);
  gateways.orders.place = place;
  await press("次へ");
  await heading("ご注文の確認");
  await press(/注文を確定する.*¥480/);
  await heading("ご注文を受け付けました");
});
