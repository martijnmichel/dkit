# dkit

**Install Directus modules you own** — schema, permissions, flows, and frontend UI blocks for **Next.js** in one command.

**[dkit.run](https://dkit.run)** · npm [`@kurbo/dkit`](https://www.npmjs.com/package/@kurbo/dkit) · MCP `@dkit/mcp`

```bash
npx @kurbo/dkit init
npx @kurbo/dkit add blog --seed
```

Requires **Directus 11+** (best on **12.2+** for additive schema merge). Always back up or use a staging instance before applying modules.

**Directus 12 Core (no license):** public permissions use flat rules (`fields: ["*"]`). Row filters / field subsets need a Directus license; UI blocks already filter `status = published` in queries.

**Supported today:** Next.js + UI kits `shadcn` | `minimal`. Nuxt/Vue registry files exist in the monorepo but are **not** offered by the published CLI yet.

## Install modes

```bash
dkit add blog
dkit add blog --template list=blog-list-cards
dkit add blog --with blog-list-cards,blog-detail
dkit add blog --schema-only
dkit add blog --dry-run
dkit add blog --yes --path /blog --prefix dkit_   # CI / non-interactive
dkit list
dkit doctor
```

Blog ships multiple **component variants per slot** (`list`, `detail`). UI kit (`shadcn` | `minimal`) comes from `dkit.json` `uiAdapter`. Defaults are used unless you pass `--template` or `--with`.

Interactive `dkit add` **always asks** for:

- **Collection prefix** (default `dkit_` from `dkit.json`, e.g. `posts` → `dkit_posts`)
- **Route base path** whenever the module declares one (e.g. `/blog`) — not only on conflicts

Generated `lib/dkit/config.ts` exposes `collections` and `moduleBasePath()` for UI blocks.

Anonymous CLI usage (command name, flags, version — no paths/tokens) goes to `telemetry.dkit.run`. Opt out: `DKIT_TELEMETRY=0`, `DO_NOT_TRACK=1`, or `dkit --no-telemetry …`. Privacy: [dkit.run/privacy](https://dkit.run/privacy/).

## Auth

Install-time auth uses a **static admin token** (or email/password then paste a token). Browser OAuth is not used for schema apply — Directus MCP OAuth only covers `/mcp`, not Admin API schema endpoints.

---

## This repository

Monorepo for the CLI, registry, MCP server, and [dkit.run](https://dkit.run) docs site.

| Path | Purpose |
|------|---------|
| `packages/cli` | Published npm package `@kurbo/dkit` |
| `packages/mcp` | MCP server `@dkit/mcp` (registry discover + `dkit add` drafts) |
| `packages/schema` | Schema / policies / flows / seed apply |
| `packages/shared` | Manifest + `dkit.json` Zod schemas |
| `packages/registry` | Modules (`dkit:module`) + UI blocks (`dkit:block`) |
| `apps/www` | Docs + `/api` premium registry → [dkit.run](https://dkit.run) |
| `docker/directus` | Ephemeral local Directus for testing |
| `docker/www` | Build & run the docs site (Next.js) |

### Local CLI

```bash
pnpm install
pnpm dkit:link          # build + ~/.local/bin/dkit → monorepo CLI (npx stays published)
dkit --help
dkit init               # prompts for URL + token (flags only prefill)
dkit init --yes --url … --token …   # CI / non-interactive

# or without PATH shim:
pnpm dkit --help
# published package (prod registry):
npx @kurbo/dkit --help
```

Stack: **Commander** (commands/flags) + **@clack/prompts** (interactive questions).

### Develop

```bash
pnpm install
pnpm --filter @dkit/shared build
pnpm --filter @dkit/schema build
pnpm --filter @kurbo/dkit build
pnpm --filter @dkit/www dev
```

### Docs site (Docker)

Next.js app (docs + `/api` premium registry) — same image used for [dkit.run](https://dkit.run).

```bash
# build + run locally → http://localhost:3082
pnpm www:up
# or:
docker compose -f docker/www/compose.yaml up --build
# different host port: DKIT_WWW_PORT=3090 pnpm www:up

pnpm www:down
```

Production (production host): secrets in `<secrets>/dkit.env`, compose pointer in `deploy/.env`:

```bash
# once
sudo cp deploy/dkit.env.example <secrets>/dkit.env   # fill Stripe/Resend
cp deploy/.env.example deploy/.env                       # DKIT_ENV_FILE=<secrets>/dkit.env

cd <app-root>/deploy && docker compose up -d
```

Dockerfile: `apps/www/Dockerfile` (build context = repo root).

### Local Directus

```bash
pnpm directus:up       # Directus 12 → http://localhost:8010
pnpm directus:up:all   # + Directus 11 profile → :8011
# admin@example.com / dkit-admin
pnpm directus:reset    # wipe volumes + restart (12)
pnpm directus:reset:all
```

`directus:up` / `directus:reset` wait until Directus is ready, stamp a stable static admin token (`dkit-dev-static-token`), print an **auto-login** link, and open it in the browser (`DKIT_DIRECTUS_OPEN=0` to skip). Re-run just that step with `pnpm directus:ready`.

Optional Directus **commercial license** (v12 / `:8010` only):

```bash
cp docker/directus/.env.example docker/directus/.env
# set LICENSE_KEY=DXXXX-… (or LICENSE_TOKEN=… for offline — not both)
pnpm directus:up
# if already running:
docker compose -f docker/directus/compose.yaml up -d --force-recreate directus
```

Confirm under **Settings → License**. Key binds to `PUBLIC_URL` (`http://localhost:8010`).

Then in a Next.js app (token is set automatically after up/reset):

```bash
npx @kurbo/dkit init --url http://localhost:8010 --token dkit-dev-static-token
npx @kurbo/dkit add blog --seed
```

### Example apps (re-testable)

```bash
pnpm directus:up
export DIRECTUS_TOKEN=dkit-dev-static-token

# Next.js playground (:3001)
pnpm example:next:setup
pnpm --filter @dkit/example-next dev
pnpm example:next:clear    # wipe generated components/dkit + lib/dkit
pnpm example:next:reset    # clear + re-add blog

# Next.js + next-intl multilocales (:3003) — prefix ml_
pnpm example:next-intl:setup
pnpm example:next-intl:dev
# → http://localhost:3003/en-US/blog  ·  /nl-NL/blog
```

`directus:reset` wipes the Directus DB volumes for a clean schema re-apply.

CLI Directus e2e (wipe → bootstrap static token → `init` / `add` / re-add on **12 and 11**):

```bash
pnpm test:e2e:directus          # both majors
pnpm test:e2e:directus:12       # Directus 12 only (:8010)
pnpm test:e2e:directus:11       # Directus 11 only (:8011)
# keep existing DBs: DKIT_E2E_SKIP_RESET=1 pnpm test:e2e:directus
```

Unit/file-writer tests stay offline (`pnpm --filter @kurbo/dkit test`).

> **Contributors:** a Nuxt playground still lives under `examples/nuxt` for internal testing. The public CLI rejects `--framework nuxt` until that path is re-enabled.

## License

**Open core.** The public repository, CLI (`@kurbo/dkit`), and free modules/blocks are **MIT**.

Premium modules (starting with **page-builder**, $99 one-time / lifetime) live in the private [`dkit-registry-premium`](https://github.com/martijnmichel/dkit-registry-premium) repo (commercial license), mounted here as the `packages/registry-premium` submodule. Buyers get one durable key; later products merge onto it. See [docs/premium](https://dkit.run/docs/premium/).

```bash
git submodule update --init --recursive   # maintainers
pnpm premium:push                         # push premium submodule (parent commit already syncs it)
pnpm premium:pack                         # tarballs for /api/registry
# apps/www/.env.local from .env.example (Stripe test keys)
pnpm dev:www                              # www (docs+/api) + stripe listen
pnpm dev:www:only                         # www only
```
