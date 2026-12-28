import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { createHttpGateways } from "./adapters/http/http-gateways";
import { openDemoPaymentForm } from "./adapters/in-memory/demo-payment-form";
import { createInMemoryGateways, withLatency } from "./adapters/in-memory/in-memory-gateways";
import { openStripePaymentForm } from "./adapters/stripe/stripe-payment-form";
import { App } from "./ui/App";
import { GatewaysContext } from "./ui/gateways";
import "./ui/styles.css";

// The composition root: the only place that knows which adapters are in use.
const gateways =
  import.meta.env.VITE_GATEWAYS === "in-memory"
    ? withLatency(createInMemoryGateways(location.hostname), 1200)
    : createHttpGateways({ stripe: openStripePaymentForm, demo: openDemoPaymentForm });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <GatewaysContext value={gateways}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </GatewaysContext>
    </QueryClientProvider>
  </StrictMode>,
);
