# Project context

## Goal
Let a coffee shop take **takeout orders online**: customers browse the menu, customize drinks, pay, and follow their order until pickup.

## Tech pillars
- **Backend:** [Medusa v2](https://docs.medusajs.com) used purely as a headless commerce **API** (products, carts, checkout, orders, payments).
- **Clients:** several, all consuming the same API:
  - **Web** (planned: Next.js)
  - **Mobile** (planned: React Native with Expo)
- **Animations:** both clients show coffee-brewing animations (e.g. while an order is being prepared) and they must look and behave the same on each platform.
- **Language:** TypeScript everywhere (backend, clients, shared packages).

## Proposed repository layout (monorepo)
```
apps/
  api/        # Medusa v2 server (+ admin)
  web/        # Next.js storefront
  mobile/     # Expo app
packages/
  api-client/ # typed wrapper around Medusa JS SDK, shared by web & mobile
  brew-animations/ # animation assets + shared state logic (see plan-animations.md)
  types/      # shared domain types (drink options, brew states…)
```
Tooling suggestion: pnpm workspaces + Turborepo.

## Domain notes
- Menu items = Medusa products; sizes / milk / extra shots = variants or option-based line item metadata.
- Takeout specifics not covered out of the box by Medusa:
  - pickup time slot selection
  - a **preparation status** (`received → grinding → brewing → ready → picked_up`) distinct from Medusa's order/fulfillment status. Planned as a custom Medusa module + store API route; clients poll or subscribe (SSE) to it.
- No shipping: fulfillment is "pickup in store".

## Infrastructure (backend)
- Node 20+, PostgreSQL, Redis (event bus / cache in production).

## Status
Repository just created. No code yet. Current focus: see `plan-animations.md`.
