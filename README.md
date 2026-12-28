# Sammy

White-label online pickup ordering for restaurants and cafes. See [CLAUDE.md](CLAUDE.md) for the architecture and its rules.

## Run

Needs Node 22.23.4+ and pnpm 10.

```sh
pnpm install
pnpm dev
```

- Storefronts: http://kumo.localhost:5173 and http://lumbre.localhost:5173
- API: http://kumo.localhost:3000/api/shop, `/api/menu`, `/api/pickup-slots`

The storefront calls the API through `/api` on its own address. This way, the API runs on in-memory adapters: it needs no database and forgets everything on restart.

To work on the storefront without the API, run it on its own in-memory adapter:

```sh
VITE_GATEWAYS=in-memory pnpm --filter @sammy/storefront dev
```

```sh
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

In production, serve `apps/storefront/dist` and proxy `/api` to the API on the same address, keeping the original `Host`.

## With PostgreSQL and Medusa

Copy `.env.example` to `.env` and fill it in. Each shop is described by a file in `tenants/`. For each of `kumo` (port 9001) and `lumbre` (port 9002):

```sh
pnpm build                              # once
pnpm tenant provision kumo --port 9001
pnpm tenant menu kumo                   # optional: a sample menu
pnpm tenant admin kumo --email owner@example.com --password <password>
pnpm tenant dev kumo --port 9001        # admin at http://localhost:9001/app
```

Then `pnpm dev:full` runs the API and the storefront on them.

Shop owners set each product's cost and commission on its page in the Medusa admin, which shows what is left after our commission and Stripe's fee. A product without a cost, price or tax rate stays off the menu. The tax rate is under Settings, Tax Regions. Fulfilling an order there tells the buyer it is ready; marking it delivered means it was collected.

`provision` creates the tenant's schema, runs all migrations, sets the shop up for pickup and registers it with the API. Run it again to migrate the tenant after an upgrade, or to apply a changed profile (its theme, hours and address; currency, country and tax rate are only read the first time). Pass `--url` when Medusa doesn't run on localhost. In production, `pnpm build` once, then `pnpm tenant start <slug> --port <port>` for each tenant.

## API settings

| Variable | Default | |
| --- | --- | --- |
| `PORT` | `3000` | |
| `DATABASE_URL` | none | PostgreSQL. Without it, the API runs in memory |
| `COMMERCE_PLATFORM_SECRET` | none | Required with `DATABASE_URL`. See `.env.example` |
| `PLATFORM_DOMAIN` | `localhost` | Shops live at `<slug>.<PLATFORM_DOMAIN>` |
| `SESSION_COOKIE_DOMAIN` | none | Set it to the platform domain to share one sign-in between all shops |
| `TRUST_PROXY` | `0` | Number of proxies in front of the API |

## What's next

1. Stripe adapter. `PaymentGateway` already passes the commission as `platformFee`; until then, no money moves. Payment is taken before the order is saved, so authorize first and capture after, or a shop that sells out in between leaves a paid order that doesn't exist.
2. A way for shop owners to edit their theme. Until then it comes from `tenants/<slug>.json`.
