# Sammy

White-label online ordering for restaurants and cafes. Every shop (tenant) gets its own subdomain, colors and animations. Pickup only: there is no delivery anywhere in the product.

Made for Japan first: everything buyers read is in Japanese, and prices are in yen. The shop owner's admin starts in Japanese, and can be switched to English in the profile: every text there needs both, in `apps/commerce/src/admin/i18n` (use `useText`) or, for errors from the server, `apps/commerce/src/lib/messages.ts`. Developers' text (code, comments, logs, docs) is in English. Medusa's own admin wording is about shipping: the same translations replace it with pickup wording, so check them after a Medusa upgrade. Currency is a setting of each shop, so that others can come later: never assume yen in code.

## Layout

- `apps/api`: NestJS. The only backend the storefront talks to. Resolves the tenant, owns buyer accounts, pickup times, ordering and commission.
- `apps/commerce`: Medusa. One codebase, one running instance per tenant.
- `apps/storefront`: React (Vite, Tailwind v4). One build for all shops.
- `packages/contracts`: HTTP types and Zod schemas shared by the API and the storefront. Public to buyers.
- `packages/commission`: tax, margin, commission, card fees. Shared by the API and Medusa, never by the storefront.
- `apps/api/src/manager.ts`: a second NestJS process, private, which creates, starts and stops the tenants' Medusa instances (`src/instances`).
- `tenants/<slug>.json`: a shop's profile, read when it is created or updated.
- `scripts/tenant.ts`: `pnpm tenant`, the command line for the manager.

TypeScript only. `README.md` has the commands.

## Rules that must hold

**Tenants**
- The tenant comes from the request's subdomain and nothing else: no header, body or query parameter. Proxies must keep the original `Host`.
- Every port method that touches a shop's data takes the tenant's id.
- Each tenant has its own PostgreSQL schema (`tenant_<slug>`) and its own JWT and cookie secrets. Never share secrets: Medusa would accept one shop's admin in another's instance.
- Medusa's migrations are not safe for several schemas in one database by themselves. `apps/api/src/instances/adapters/medusa/tenant-schema.ts` explains and works around it. After a Medusa upgrade, create two tenants in an empty database to check.
- Shops' data (menu, orders) lives in their own schema, behind their Medusa. The `platform` schema holds what is the platform's: tenants, buyers, sessions, commission.
- The API calls Medusa's `/platform` routes with a token per tenant. Its secret is not the one behind Medusa's logins, and must stay separate.
- The manager holds the master secret behind every shop's admin logins. The API must never get it: keep them separate processes, and `InstancesModule` out of `AppModule`.
- A Medusa gets only what `medusa-environment.ts` lists: no Stripe keys, and no secret of the platform or another shop.
- `tenant.running` is what opens a shop to buyers. Only set it once its Medusa answers. The API answers 503 for a stopped shop.
- What the owner sets while the shop is in use (`nextDayPickup`) is in the `platform` schema, next to the opening hours, and never in `tenants/<slug>.json`: `update` would undo it. Medusa's admin changes it through `/api/shop-instance`.
- Generate Medusa migrations with `pnpm tenant generate <slug> <module>` only. Medusa's own command writes that tenant's schema into the migration, for every tenant.
- Buyers are the exception: one account works in every shop, so `identity` has no tenant.

**Commission**
- A percentage of what the margin leaves after the card fee: price without tax, minus cost, minus Stripe's 3.6%. See `packages/commission`. The fee is an estimate, because Stripe only tells the real one after the payment.
- Each product has its own rate, which the shop chooses: 5% suggested, 3% at least. Medusa and the API both check it.
- A product sold at a loss pays nothing and doesn't lower the commission on others.
- Menu prices include tax. Food has the reduced rate; products of the type `STANDARD_TAX_TYPE` have the standard one.
- Every menu item needs a cost. Never treat a missing cost as zero: it would charge the shop on its sales price. An item without one stays off the menu.
- Costs, profit and commission never reach buyers. Map API responses field by field.

**Payments**
- Stripe Connect with direct charges, on the shop's own account. The shop pays Stripe's fee, and ours is `application_fee_amount`. Never charge on the platform's account.
- Only the API holds Stripe's keys. A shop's Medusa asks the API, at `/api/shop-instance`, with its own token.
- Hold the money, save the order, take the money, tell Medusa it is paid. `SettleOrder` and `RecoverPayment` must stay safe to repeat.
- Medusa shows orders as paid or refunded from its own payment records. `recordPaymentWorkflow` writes them, through our payment provider (`modules/shop-payment`), so that every refund in Medusa goes through the API.
- Cancelling an order refunds the buyer in the same Medusa workflow (`workflows/hooks`). If the refund fails, the order stays.
- We keep our commission when a shop refunds: the buyer gets everything back, and the shop pays the difference. Never set `refund_application_fee`.
- A payment's shop is the owner of its Stripe account, never its metadata: shops can edit that.

**Orders in Medusa**
- A fulfillment means "ready at the counter", and delivered means "collected". `markOrderReadyWorkflow` and `markOrderCollectedWorkflow` do both, for the order's page and the dashboard.
- We create orders without Medusa's checkout, so `placePickupOrderWorkflow` reserves stock itself. Keep that: items can't be marked as ready without it.
- Every product has a stock. `trackStockWorkflow` sees to it, from hooks on Medusa's own workflows, and `keepStockTracked` stops Medusa's forms from turning it off, which would delete the count. New products start at zero.
- A sold-out item stays on the menu, marked as such. Buyers only learn that (`soldOut`), never the count.
- What the shop sees and sets is how many are left to sell, without what open orders reserved: use `setStockWorkflow`.
- The dashboard (`admin/routes/counter`) is where the admin opens: orders and stock, one press each. Keep what staff do all day there, not in submenus. `migration-scripts/simplify-admin.ts` hides the parts of Medusa's menu that do nothing here.
- Our widgets show up below Medusa's own sections. Only the page's default layout moves them (`migration-scripts/show-ready-button-first.ts`).

**Money** is an integer in the currency's minor unit (JPY has none). Medusa stores decimal amounts: `apps/commerce/src/lib` converts, so nothing outside Medusa sees them.

**Themes** are data (`ShopResponse.theme`). Components use the tokens in `styles.css`, never a literal color or duration. Respect `prefers-reduced-motion`. Each shop picks its animations by name (`theme.motion`):

- `loading` (e.g. a coffee cup filling up): `ui/animations/Loader.tsx`. Use `Loader` or `PageLoader` for every wait. On arrival, the menu's plays for at least 3 seconds (`ui/enjoyLoading.ts`), so that people get to enjoy it.
- `addToCart` (button press): `ui/animations/AddToCart.tsx`.
- `entrance`, `ambient` and `tempo`: `styles.css`, `ui/Ambient.tsx`.

To add one, add its name to `packages/contracts` and `tenancy/domain/theme.ts`; the compiler then points at what is missing. Keyframes go in `styles.css`.

**Checkout** (`ui/pages/CheckoutPage.tsx`) has one step per screen: pickup time, account (only when signed out), card, confirm. Each must fit a small phone (375 × 553) without scrolling, long orders aside. The step is in the address, for the phone's back button. The payment form stays on the page, hidden, until the order is placed: Stripe reads the card from it.

## Hexagonal architecture

Dependencies point inwards: `adapters` -> `application` -> `domain`. `pnpm lint` enforces it.

- **API**, per feature: `domain/` (rules), `application/` (use cases and `*.port.ts`), `adapters/{http,in-memory,...}`, and a Nest module that wires them. Ports are abstract classes, which double as injection tokens. Domain and application code imports neither Nest nor Zod.
- **Storefront**: `domain/`, `application/ports.ts`, `adapters/`, `ui/`. Only `main.tsx` picks adapters.
- **Medusa** keeps its own structure (module, workflow, route), as its skills describe.

For anything new: write the port and its in-memory adapter first, then the real adapter (PostgreSQL, Stripe, Medusa, HTTP). Keep the in-memory one for tests, and run both through `apps/api/test/adapters.spec.ts`. `DATABASE_URL` decides which ones the API uses.

## Skills

`.claude/settings.json` enables the official NestJS and Medusa skills. Use them for work in `apps/api` and `apps/commerce`.
