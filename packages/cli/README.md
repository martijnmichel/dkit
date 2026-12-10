# @kurbo/dkit

CLI to install Directus modules (schema, permissions, flows) and **Next.js** UI blocks (`shadcn` | `minimal`) into your project.

```bash
# Greenfield: new Next.js app + recipe modules + SEO-ready site overlay
npx @kurbo/dkit create blog my-blog

# Provision Directus only (local compose or Railway)
npx @kurbo/dkit setup
npx @kurbo/dkit setup --railway   # installs Railway CLI if needed, then railway login

# Existing app
npx @kurbo/dkit init
npx @kurbo/dkit add blog --seed
```

## Recipes

`dkit create <recipe> [directory]` scaffolds Next.js into an empty folder, then asks how to run Directus: local Docker Compose, hosted Railway (Railway CLI + `railway login`), or an existing URL. Local writes compose and waits for URL + token; Railway provisions, bootstraps a static token, and writes `.env.local`, then installs modules + site shell. Use `dkit setup` for the same Directus flow inside an existing repo.

| Recipe | Tier | Modules |
|---|---|---|
| `blog` | free | settings, navigation, pages, blog, contact-form |
| `business` | free | settings, navigation, pages, services, team, faq, testimonials, contact-form |
| `artist` | free | settings, navigation, pages, projects, testimonials, contact-form |
| `restaurant` | premium | settings, navigation, pages, menu, booking-form, faq, contact-form |
| `influencer` | free | settings, navigation, pages, blog, projects, testimonials, booking-form, contact-form |

If you wrote compose but do not have a token yet, create defers schema and you finish with:

```bash
dkit create --continue --url http://localhost:8010 --token <token>
```

Docs: [dkit.run](https://dkit.run) · Privacy: [dkit.run/privacy](https://dkit.run/privacy/)

**Frameworks:** Next.js is supported. Nuxt is not offered in this release.

## Telemetry

Anonymous command usage is sent to `telemetry.dkit.run` (command name, flags, CLI version — never paths, tokens, or project files). Disable with `DKIT_TELEMETRY=0`, `DO_NOT_TRACK=1`, or `dkit --no-telemetry …`.
