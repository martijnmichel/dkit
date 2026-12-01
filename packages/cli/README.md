# @kurbo/dkit

CLI to install Directus modules (schema, permissions, flows) and **Next.js** UI blocks (`shadcn` | `minimal`) into your project.

```bash
npx @kurbo/dkit init
npx @kurbo/dkit add blog --seed
```

Premium modules (e.g. page-builder):

```bash
dkit login
dkit add page-builder --seed
```

Maintainers developing in this monorepo can bypass the private registry with
`DKIT_ALLOW_LOCAL_PREMIUM=1` (uses `packages/registry-premium`). Consumers
always need a license.

Docs: [dkit.run](https://dkit.run) · Premium: [dkit.run/docs/premium](https://dkit.run/docs/premium/) · Privacy: [dkit.run/privacy](https://dkit.run/privacy/)

**Frameworks:** Next.js is supported. Nuxt is not offered in this release.
**License:** MIT open core; some modules are commercial (private registry).

## Telemetry

Anonymous command usage is sent to Umami (command name, flags, CLI version — never paths, tokens, or project files). Disable with `DKIT_TELEMETRY=0`, `DO_NOT_TRACK=1`, or `dkit --no-telemetry …`.
