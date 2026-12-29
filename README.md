# Sammy

White-label online pickup ordering for restaurants and cafes in Japan. See [CLAUDE.md](CLAUDE.md) for the architecture and its rules.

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

Copy `.env.example` to `.env` and fill it in. Then:

```sh
pnpm dev:full
```

This runs the API, the storefront and the **manager**, which runs one Medusa per shop. Shops are described by files in `tenants/`. In another terminal:

```sh
pnpm tenant create kumo                 # sets it up, starts it and prints the admin's address
pnpm tenant menu kumo                   # optional: a sample menu
pnpm tenant admin kumo --email owner@example.com --password <password>

pnpm tenant list                        # every shop, its address and how it is doing
pnpm tenant stop kumo                   # buyers read that the shop is closed. Its data stays
pnpm tenant start kumo
pnpm tenant update kumo                 # after changing its profile, or upgrading
```

For a new shop, copy `tenants/kumo.json` to `tenants/<slug>.json`, change it and run `create`. A shop gets the first free port from 9001, or the one in `--port`, and keeps it.

Shop owners set each product's cost and commission on its page in the Medusa admin, which shows what is left after our commission and Stripe's fee. A product without a cost, price or tax rate stays off the menu. Products are taxed at the reduced rate for food (8%). Give alcohol and goods the product type 標準税率（酒類・雑貨など） to tax them at 10%. Both rates are under Settings, Tax Regions. The admin opens on its dashboard. 在庫 lists every product with how many are left: press + or −, type a number, or press 売り切れにする to sell no more of it at once: buyers see it as 売り切れ. New products start at zero, so they show as sold out until you count them. Orders take from the stock, and cancelling gives it back. 受け取りカウンター lists what is still to prepare or hand over by pickup time, with a button for each step. It refreshes every ten seconds, rings for each new paid order unless the device is muted (each device picks its own sound next to the mute button), and leaves out orders more than seven days past their pickup time. Below it, 閉店後の翌営業日分の注文 decides what happens after the day's last pickup time: buyers order for the next open day (the default), or ordering closes until midnight. The 準備完了 button on an order's page tells the buyer it is ready, and 受け取り済みにする means it was collected. Cancelling the pickup (受け取り #1) undoes the first.

`create` makes the shop's schema, runs all migrations, sets the shop up for pickup and opens it to buyers once its Medusa answers. `update` closes the shop for a moment to do the same. It applies the profile's theme, hours and address: currency, country and tax rates are only read the first time.

The manager restarts a Medusa that crashes or stops answering, and when it starts, it brings back the shops that were running. It writes their logs to its own, after the shop's name. In production, run `pnpm build`, then `pnpm manager` on the machine for the Medusas. It must start before the API after an upgrade, because it migrates the platform's tables too. It only listens to its own machine, so run `pnpm tenant` there.

The admin starts in Japanese. To use it in English, open the user menu, プロフィール設定, edit the profile and change 言語.

## Payments

Each shop has its own Stripe account, connected to ours with Stripe Connect. Payments are direct charges: the buyer pays the shop, Stripe takes its fee from the shop, and our commission moves to our account in the same payment (`application_fee_amount`).

Without Stripe keys, payments are play money. To use Stripe, start with a sandbox:

1. In our Stripe account, turn on Connect.
2. Put the secret and publishable keys in `.env`.
3. Add a webhook for events on **connected accounts**, to `/api/stripe/webhook` on any address of the API, with the events `payment_intent.amount_capturable_updated` and `payment_intent.succeeded`. Put its signing secret in `.env`. Locally: `stripe listen --events payment_intent.amount_capturable_updated,payment_intent.succeeded --forward-connect-to localhost:3000/api/stripe/webhook`.
4. Each shop owner opens Settings, お支払いの受け取り in their Medusa admin and signs up with Stripe. Buyers can't order from the shop until Stripe approves it.

The money is held first, then the order is saved, then the money is taken, so nobody pays for an order that doesn't exist. The webhook finishes what stops halfway: it takes the money for a saved order, releases it after ten minutes when there is none, and tells the shop's Medusa that an order is paid when that failed.

When a shop cancels an order in Medusa, the buyer automatically gets the full amount back from the shop's Stripe balance. We keep our commission and Stripe keeps its card fee, so the shop bears both. Medusa's own refund button on a payment does the same without cancelling, for the full amount only. If the refund fails, the order isn't cancelled. If the shop's balance is too low, Stripe holds the refund until there is enough, and gives up after 45 days: the order's page in Medusa shows where it stands.

## API settings

| Variable | Default | |
| --- | --- | --- |
| `PORT` | `3000` | |
| `DATABASE_URL` | none | PostgreSQL. Without it, the API runs in memory |
| `COMMERCE_PLATFORM_SECRET` | none | Required with `DATABASE_URL`. See `.env.example` |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | none | See Payments. Required in production |
| `PLATFORM_DOMAIN` | `localhost` | Shops live at `<slug>.<PLATFORM_DOMAIN>` |
| `SESSION_COOKIE_DOMAIN` | none | Set it to the platform domain to share one sign-in between all shops |
| `TRUST_PROXY` | `0` | Number of proxies in front of the API |

## Manager settings

It also needs `DATABASE_URL`, `COMMERCE_MASTER_SECRET` and `COMMERCE_PLATFORM_SECRET`. The API must not get the master secret.

| Variable | Default | |
| --- | --- | --- |
| `MANAGER_PORT` | `3100` | On 127.0.0.1 only |
| `PLATFORM_API_URL` | `http://localhost:3000` | Where the Medusas reach the API |
| `INSTANCES_HOST` | `localhost` | Where the API reaches the Medusas. Used when a shop is created or updated |
| `ADMIN_URL` | the Medusa's own port | Where owners open their admin, such as `https://{slug}-admin.example.com` |
| `PLATFORM_DOMAIN` | `localhost` | The same as the API's |

## What's next

1. The tax on food goes from 8% to 1% on 1 April 2027, for two years. Every shop's reduced rate has to change that day, for orders picked up from then on.
2. PayPay, and Apple Pay and Google Pay. Cards only for now.
3. A way for shop owners to edit their theme. Until then it comes from `tenants/<slug>.json`.
