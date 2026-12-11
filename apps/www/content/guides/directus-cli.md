---
title: "Directus CLI: schema sync, templates, and modules"
description: "Compare d6s, directus-template-cli, and dkit — the three tools people mean when they search Directus CLI."
heading: "Directus CLI"
keywords: "Directus CLI, d6s, @directus/cli, directus-template-cli, dkit, Next.js"
---

## Overview

Search results for **Directus CLI** jump between a few packages with overlapping names. Today that usually means one of three:

1. **`@directus/cli` (`d6s`)** — sync schema and admin config between Directus instances  
2. **`directus-template-cli`** — scaffold or apply official starters (CMS, CRM, …)  
3. **`@kurbo/dkit`** — install schema, access, services, and Next.js UI as modules into your own project  

They solve different jobs. This page puts them next to each other so you can match the command to what you’re trying to do.

![d6s, template-cli, and dkit](/docs/directus-cli-map.svg)

## Comparison

| | `@directus/cli` (`d6s`) | `directus-template-cli` | `@kurbo/dkit` |
| --- | --- | --- | --- |
| From | Directus | Directus Labs | Kurbo |
| Job | Sync schema/config between instances | Init / apply full project templates | Install modules into a Next.js + Directus project |
| Typical commands | `d6s sync pull` / `diff` / `push` | `init`, `apply`, `extract` | `init`, `add`, `create` |
| Output | Config files you commit and push to another Directus | A starter repo (CMS, CRM, …) | Collections, policies, `lib/dkit`, UI in **your** repo |
| Frontend | None (Directus admin config only) | Optional (Next, Nuxt, Astro, SvelteKit on CMS) | Next.js (`shadcn` or `minimal`) |
| Best when | Staging and production need the same admin config | You want a fresh project from an official starter | You want blog, pages, contact, etc. as installs |

## Why dkit

`d6s` moves config you already made. Template-cli gives you a whole starter to fork. dkit sits in the gap: the blog / pages / contact / nav work you rebuild on every Directus + Next project, installed as source in your repo — schema, policies, services, and UI that match.

Longer write-up: [Why dkit](/docs/why/).

## `@directus/cli` (`d6s`)

Package: [`@directus/cli`](https://www.npmjs.com/package/@directus/cli). On major **12** the binary is `d6s` (also registered as `directus-cli`). That release is **Environment Sync**: connect to a Directus URL with a credential, pull schema and configuration into files on disk, diff what a push would change, then push to another profile.

```bash
npm install -g @directus/cli@12
d6s --version

d6s profile add staging
d6s sync pull --from staging
d6s sync diff --to production
d6s sync push --to production

# interactive pull → push
d6s sync
```

Profiles store instance URL + credential so CI and local use the same names. Sync is scoped with flags (`--collections`, `--flows`, `--no-schema`, and so on) when you don’t want the entire instance. Resource selection and dependency rules are documented in the [Environment Sync reference](https://directus.com/docs/guides/environment-sync/reference).

What people use it for:

- Keep staging and production on the same data model and admin config
- Review config changes in git before they hit production
- Run sync in CI with `--no-interactive` / `--json`

Requirements: Directus **12.2.0+**. Start with the [quickstart](https://directus.com/docs/guides/environment-sync/quickstart).

### npm majors

`@directus/cli` has shipped different products under the same name. Older majors were an earlier client CLI; **12** is Environment Sync (`d6s`). If a blog post’s commands don’t match `d6s sync …`, check which major they installed.

```bash
npm install -g @directus/cli@12
```

## `directus-template-cli`

Package: [`directus-template-cli`](https://www.npmjs.com/package/directus-template-cli). This is the CLI Directus’s own getting-started docs recommend for “try a project.” It can **init** a new folder (Directus + optional frontend), **apply** a template onto an instance, and **extract** a template from an instance.

```bash
npx directus-template-cli@latest init
npx directus-template-cli@latest init my-site --template=cms --frontend=nextjs
npx directus-template-cli@latest apply
npx directus-template-cli@latest extract
```

`init` flags cover template name or GitHub URL, frontend choice, git, dependency install, and license / `LICENSE_KEY` when a starter has a licensed variant (Directus 12 tiers).

### Official starters

Source: [directus-labs/starters](https://github.com/directus-labs/starters).

| Template | What it is |
| --- | --- |
| `blank` | Minimal Directus baseline |
| `cms` | Website CMS — pages, posts, forms, page-builder blocks; frontends for Next / Nuxt / Astro / SvelteKit |
| `cms-i18n` | CMS + locales (needs a Directus license tier that fits the schema) |
| `help-center` | Help / docs style content |
| `simple-crm` | Small CRM shape |
| `simple-ecommerce` | Products-oriented starter |

That’s the whole built-in list. `--template` can also be a GitHub tree URL if you maintain your own. There isn’t a large third-party module marketplace inside this CLI — it’s a few full projects plus BYO.

`cms` is the one teams usually mean when they say “the Directus Next starter.” It includes a lot in one shot (schema, permissions flavor, frontend). That’s useful on an empty folder. On an existing app you often only wanted one slice of that schema, which is the gap dkit targets.

Directus Labs still frames template apply as better for POCs, demos, and new setups than as a careless prod overlay — back up first either way.

## `@kurbo/dkit`

Package: [`@kurbo/dkit`](https://www.npmjs.com/package/@kurbo/dkit). Site: [dkit.run](https://dkit.run/). dkit is a CLI for **modules**: each module is schema + access + TypeScript services + Next.js UI that land in **your** repo and **your** Directus project. You add what you need instead of forking a monolith starter.

```bash
npx @kurbo/dkit init
npx @kurbo/dkit add blog --seed
npx @kurbo/dkit add pages
npx @kurbo/dkit add contact-form
npx @kurbo/dkit add navigation
npx @kurbo/dkit list
npx @kurbo/dkit doctor
```

CI / non-interactive:

```bash
npx @kurbo/dkit add blog --yes --path /blog --prefix dkit_
npx @kurbo/dkit add blog --schema-only
npx @kurbo/dkit add blog --dry-run
```

Greenfield (Next scaffold + Directus provisioning + recipe modules):

```bash
npx @kurbo/dkit create blog my-blog
npx @kurbo/dkit create business my-site --railway
npx @kurbo/dkit create blog my-blog --directus-compose
```

### What an `add` installs

Depends on the module, but the pattern is consistent:

1. **Schema** — collections, fields, relations (collection prefix from `dkit.json` / prompts, default `dkit_`)
2. **Access** — policies for public read, admin, and server writes where needed
3. **Services** — helpers in `lib/dkit/<module>.ts` (`getBlogPosts`, `getPageBySlug`, …) that you own and edit
4. **UI** — Next blocks for your UI kit (`shadcn` or `minimal`), including routes when the module declares a base path
5. **Optional seed** — `--seed` loads sample items so the UI isn’t empty

Module directory (previews, schema, install notes): [docs/modules](/docs/modules/). First-run path: [getting started](/docs/getting-started/). Full flag list: [CLI reference](/docs/cli/). Agents can use the [MCP server](/docs/mcp/) to list modules and draft `dkit add`.

Supported app stack today: **Next.js** + UI kits **shadcn** | **minimal**. Directus **11+** (12.2+ recommended for additive schema merge).

## Using more than one

| Goal | Tool |
| --- | --- |
| Empty folder → official CMS sample + frontend | `directus-template-cli` |
| Existing or new Next app → add blog / pages / contact as modules | dkit |
| Staging config should match production | `d6s` |

Common combo: develop with dkit on one instance, then use `d6s` when that Directus config needs to move to another environment. Template-cli and dkit both leave you with a Directus project that `d6s` can sync later — they’re install paths, not sync tools.

## Side-by-side commands

Environment sync:

```bash
npm install -g @directus/cli@12
d6s profile add staging
d6s sync pull --from staging
d6s sync push --to production
```

Official starter:

```bash
npx directus-template-cli@latest init my-site --template=cms --frontend=nextjs
```

Modules into your Next + Directus project:

```bash
npx @kurbo/dkit init
npx @kurbo/dkit add blog --seed
```

## FAQ

### Is dkit the official Directus CLI?

No. Environment sync is `@directus/cli` / `d6s`. Project templates are `directus-template-cli`. dkit is a separate CLI (Kurbo) for Next.js + Directus modules.

### What do people usually mean by “Directus CLI”?

In current docs and npm traffic, either Environment Sync (`d6s`) or the template CLI. Older articles may describe earlier `@directus/cli` majors — pin the major before copying commands.

### Can I use dkit on an existing Next.js app?

Yes. That’s a primary path: `dkit init` with your Directus URL + static admin token, then `dkit add` per module. See [getting started](/docs/getting-started/).

### Does dkit replace d6s?

No. `dkit add` applies that module’s schema and policies to one project. It does not pull/diff/push a full instance between environments. Use `d6s` for that.

### How many templates does template-cli ship?

Six in `directus-labs/starters` right now (table above). Anything else is a custom GitHub template URL.

### How is dkit different from template-cli?

Template CLI → full starters. dkit → installable modules (blog, pages, contact, page builder, …) into the repo and Directus you already run, including non-empty projects.

### Does dkit require Next.js?

Yes for the published UI path. Registry and CLI prompts are Next-only with `shadcn` and `minimal` kits.

### Can I run dkit and d6s on the same project?

Yes. Install features with dkit; sync instance config across environments with d6s when you need to.

### Where are dkit commands documented?

[CLI reference](/docs/cli/), [getting started](/docs/getting-started/), [modules](/docs/modules/), [why dkit](/docs/why/).
