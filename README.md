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

Both run on in-memory adapters, so they need no database, forget everything on restart, and are not connected to each other yet. The API refuses to start with `NODE_ENV=production` until sessions have a real store.

```sh
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

## Medusa tenants

Needs PostgreSQL. Copy `.env.example` to `.env` and fill it in, then:

```sh
pnpm tenant provision kumo --name "Kumo Coffee" --currency jpy --country jp
pnpm tenant admin kumo --email owner@example.com --password <password>
pnpm tenant dev kumo --port 9001       # admin at http://localhost:9001/app
```

`provision` creates the tenant's schema, runs all migrations and sets the shop up for pickup. Run it again after a Medusa upgrade to migrate the tenant. In production, `pnpm build` once, then `pnpm tenant start <slug> --port <port>` for each tenant.

## API settings

| Variable | Default | |
| --- | --- | --- |
| `PORT` | `3000` | |
| `PLATFORM_DOMAIN` | `localhost` | Shops live at `<slug>.<PLATFORM_DOMAIN>` |
| `SESSION_COOKIE_DOMAIN` | none | Set it to the platform domain to share one sign-in between all shops |
| `TRUST_PROXY` | `0` | Number of proxies in front of the API |

## What's next

1. HTTP adapter for the storefront (`apps/storefront/src/adapters`), with `/api` proxied so that `Host` is kept.
2. PostgreSQL adapters for tenants, buyers, sessions, orders and commission.
3. Medusa adapter for the menu and orders. Medusa has no cost field, so it needs one per variant for the commission.
4. A way for shop owners to sign in and edit their theme. Until then, themes are set in the demo data.
5. Stripe adapter. `PaymentGateway` already passes the commission as `platformFee`.
