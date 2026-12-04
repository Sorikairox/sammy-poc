# Project context

## Goal
Let a coffee shop take **takeout orders online**: customers browse the menu, customize drinks, pay, and follow their order until pickup.

## Tech pillars
- **Backend:** [Medusa v2](https://docs.medusajs.com) used purely as a headless commerce **API** (products, carts, checkout, orders, payments).
- **Client:** one **Progressive Web App** (planned: Next.js) covering desktop and mobile. Customers can install it to their home screen; no native app for now.
  - The API stays client-agnostic, so a native app could be added later without backend changes.
- **Animations:** the PWA shows coffee-brewing animations (e.g. while an order is being prepared).
- **Language:** TypeScript everywhere.

## Proposed repository layout (monorepo)
```
apps/
  api/   # Medusa v2 server (+ admin)
  web/   # Next.js PWA
packages/
  types/ # shared domain types (drink options, prep statuses…) used by api and web
```
Tooling suggestion: pnpm workspaces + Turborepo.

## Domain notes
- Menu items = Medusa products; sizes / milk / extra shots = variants or option-based line item metadata.
- Takeout specifics not covered out of the box by Medusa:
  - pickup time slot selection
  - a **preparation status** (`received → grinding → brewing → ready → picked_up`) distinct from Medusa's order/fulfillment status. Planned as a custom Medusa module + store API route; the PWA polls or subscribes (SSE) to it.
- No shipping: fulfillment is "pickup in store".

## PWA specifics
- Web app manifest + service worker (e.g. Serwist for Next.js).
- Cache the menu and static assets (including animation files) for fast repeat visits; checkout always needs the network.
- "Order ready" notifications via Web Push. On iOS this only works once the app is installed to the home screen (iOS 16.4+), so the in-app order tracking screen must work on its own.

## Infrastructure (backend)
- Node 20+, PostgreSQL, Redis (event bus / cache in production).

## Status
- `apps/web`: Next.js 16 (static export) home page showcasing the Rive loaders in context, with a sample menu (`src/menu.ts`) standing in for the Medusa API (prices in Japanese yen, JPY):
  - page loader while the menu loads
  - spinner in the Add buttons
  - pull-to-refresh on touch devices, plus a Refresh link
- Hosting: Netlify, configured in `netlify.toml` (base `apps/web`, publish `out`, Node 22).
- No Medusa backend yet. Current focus: see `plan-animations.md`.
