# @kurbo/dkit

CLI to install Directus modules (schema, permissions, flows) and **Next.js** UI blocks (`shadcn` | `minimal`) into your project.

```bash
# Greenfield: new Next.js app + recipe modules + SEO-ready site overlay
npx @kurbo/dkit create blog my-blog

# Existing app
npx @kurbo/dkit init
npx @kurbo/dkit add blog --seed
```

## Recipes

`dkit create <recipe> [directory]` asks setup questions first. If you opt into local Directus, compose is written immediately so you can boot it, then the CLI waits for URL/token before scaffolding Next and installing modules + site shell.

| Recipe | Tier | Modules |
|---|---|---|
| `blog` | free | settings, navigation, pages, blog, contact-form |
| `business` | free | settings, navigation, pages, services, team, faq, testimonials, contact-form |
| `artist` | free | settings, navigation, pages, projects, testimonials, contact-form |
| `restaurant` | premium | settings, navigation, pages, menu, booking-form, faq, contact-form |
| `influencer` | premium | settings, navigation, pages, blog, projects, testimonials, booking-form, contact-form |

If you wrote compose but do not have a token yet, create defers schema and you finish with:

```bash
dkit create --continue --url http://localhost:8010 --token <token>
```

Docs: [dkit.run](https://dkit.run) · Privacy: [dkit.run/privacy](https://dkit.run/privacy/)

**Frameworks:** Next.js is supported. Nuxt is not offered in this release.

## Telemetry

Anonymous command usage is sent to Umami (command name, flags, CLI version — never paths, tokens, or project files). Disable with `DKIT_TELEMETRY=0`, `DO_NOT_TRACK=1`, or `dkit --no-telemetry …`.
