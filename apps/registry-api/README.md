# @dkit/registry-api

Authenticated premium registry + Stripe Checkout for dkit open-core.

www (`apps/www`) is a **static export**, so this API is a separate Node service.

## Local setup

```bash
cp .env.example .env
# fill STRIPE_SECRET_KEY, STRIPE_PRICE_PAGE_BUILDER, STRIPE_WEBHOOK_SECRET

pnpm --filter @dkit/registry-api install
pnpm premium:pack
pnpm dev:registry-api
```

In another terminal (Stripe CLI):

```bash
stripe listen --forward-to localhost:8787/registry/v1/webhook
# paste the whsec_… into .env as STRIPE_WEBHOOK_SECRET
```

Create a one-time **$99** Price in the Kurbo Stripe account and set `STRIPE_PRICE_PAGE_BUILDER`.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/health` | — |
| GET | `/registry/v1/index.json` | — |
| GET | `/registry/v1/products` | — |
| POST | `/registry/v1/checkout` | — |
| POST | `/registry/v1/webhook` | Stripe signature |
| GET | `/registry/v1/checkout/:sessionId/license` | — (after paid) |
| GET | `/registry/v1/me` | Bearer license |
| GET | `/registry/v1/items/:id` | Bearer license |

## CLI

```bash
dkit login          # stores license in ~/.config/dkit/credentials.json
dkit add page-builder
```
