# Examples

Local playgrounds for re-testing `dkit` installs against Directus.

| App | Port | Status | Commands |
|-----|------|--------|----------|
| [next](./next) | 3001 | **Supported** | `pnpm example:next:setup` → `pnpm example:next:dev` |
| [next-intl](./next-intl) | 3003 | **Supported** (multilocale) | `pnpm example:next-intl:setup` → `pnpm example:next-intl:dev` |
| [nuxt](./nuxt) | 3002 | Internal only (CLI gated) | see `examples/nuxt/README.md` |

All need Directus running and `DIRECTUS_TOKEN` set:

```bash
pnpm directus:up
export DIRECTUS_TOKEN=<static-admin-token>
```

- Clear generated Next UI: `pnpm example:next:clear` / `pnpm example:next-intl:clear`
- `next-intl` uses prefix `ml_` and locales `en-US` / `nl-NL` so it can share Directus with `next` (`dkit_`)
- Wipe the Directus database with `pnpm directus:reset`
