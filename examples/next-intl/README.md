# Next.js + next-intl example

Playground for **dkit multilocales** with Directus content translations and a `next-intl` locale bridge.

Locales are `en-US` / `nl-NL` (same codes as Directus `languages`). Collection prefix is `ml_` so it can sit beside the plain [`../next`](../next) example (`dkit_` prefix) on one Directus.

## Setup

```bash
# repo root
pnpm directus:up
export DIRECTUS_TOKEN=<static-admin-token>

pnpm example:next-intl:setup
pnpm example:next-intl:dev
```

Open:

- http://localhost:3003/en-US/blog
- http://localhost:3003/nl-NL/blog

Use the EN / NL switcher in the header. Content locale flows:

`next-intl getLocale()` → `lib/dkit/locale.ts` → `getBlogPosts()` / `getBlogPostBySlug()`.

Seed ships English translation rows. Add a Dutch row in Directus (`posts_translations` with `languages_code: nl-NL`) to see locale switching on content.

## Scripts

| Command | What |
|---------|------|
| `pnpm example:next-intl:setup` | Build CLI → init (`--multilocale --locale-adapter next-intl`) → add blog |
| `pnpm example:next-intl:dev` | Next on :3003 |
| `pnpm example:next-intl:clear` | Wipe generated `components/dkit` + `lib/dkit` |
| `pnpm example:next-intl:reset` | Clear → re-init → re-add blog |

## Notes

- Hand-written routes live under `app/[locale]/blog` (not the CLI-scaffolded `app/blog`).
- After setup, confirm `dkit.json` has `"multilocale": true` and `lib/dkit/locale.ts` uses `next-intl/server`.
- Docs: [/docs/localization](https://dkit.run/docs/localization/) (when published) or `apps/www/app/docs/localization`.
