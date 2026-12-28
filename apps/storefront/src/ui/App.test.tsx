import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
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
  await screen.findByText("Flat white");
  expect(theme("--shop-primary")).toBe("#2f4d6b");
  expect(theme("--shop-entrance")).toBe("entrance-rise");
  cleanup();

  open("lumbre.localhost");
  await screen.findByText("Al pastor");
  expect(screen.queryByText("Flat white")).toBeNull();
  expect(theme("--shop-primary")).toBe("#ff7a3d");
  expect(theme("--shop-entrance")).toBe("entrance-pop");
});

it.each([
  ["kumo", "loader-cup", "press-splash"],
  ["lumbre", "loader-flame", "press-sparks"],
])("plays the loading and add-to-cart animations %s chose", async (slug, loader, press) => {
  const { container } = open(`${slug}.localhost`, 30);
  expect((await screen.findByText("Loading the menu")).parentElement?.classList).toContain(loader);

  const [add] = await screen.findAllByRole("button", { name: /^Add / });
  expect(container.querySelector(`.${press}`)).toBeNull();
  fireEvent.click(add);
  expect(container.querySelector(`.${press}`)).not.toBeNull();
});

it("says so when the address belongs to no shop", async () => {
  open("nobody.localhost");
  await screen.findByRole("heading", { name: "There is no shop at this address" });
});

it("takes an order from the menu to the confirmation", async () => {
  open("lumbre.localhost");
  const add = await screen.findByRole("button", { name: "Add Al pastor" });
  fireEvent.click(add);
  fireEvent.click(add);
  fireEvent.click(screen.getByRole("link", { name: /Choose a pickup time/ }));

  fireEvent.change(await screen.findByLabelText("Name for the order"), { target: { value: "Ren" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ren@example.com" } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "correct horse" } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));

  fireEvent.click(await screen.findByRole("button", { name: "Place order, $9.50" }));
  await screen.findByRole("heading", { name: "We have your order" });
  expect(screen.getByText("Al pastor")).toBeTruthy();
});
