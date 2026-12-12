import { CodeBlock } from "@/components/code-block";
import { DocsPage, DocsSection } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { List, Plus, Stethoscope, Terminal } from "lucide-react";

const TITLE = "dkit CLI reference";
const DESCRIPTION =
  "dkit Directus CLI commands — create, setup, init, add, deploy, list, doctor. Flags plus interactive prompts; use --yes for CI.";
const PATH = "/docs/cli/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default function CliPage() {
  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: TITLE, path: PATH },
          ]),
        ]}
      />
      <DocsPage
        title="CLI reference"
        description={DESCRIPTION}
        icon={Terminal}
      toc={[
        { id: "create", label: "create" },
        { id: "setup", label: "setup" },
        { id: "init", label: "init" },
        { id: "add", label: "add" },
        { id: "deploy", label: "deploy" },
        { id: "list", label: "list" },
        { id: "login", label: "login" },
        { id: "doctor", label: "doctor" },
      ]}
    >
      <p className="mb-8 text-sm text-muted-foreground">
        Examples use{" "}
        <code className="font-mono">npx @kurbo/dkit</code> so you do not need a
        global install. After{" "}
        <code className="font-mono">npm i -g @kurbo/dkit</code>, the short{" "}
        <code className="font-mono">dkit</code> command works the same. For how
        dkit fits next to <code className="font-mono">d6s</code> and{" "}
        <code className="font-mono">directus-template-cli</code>, see{" "}
        <a href="/docs/directus-cli/">Directus CLI</a>.
      </p>
      <DocsSection id="create" title="create" icon={Terminal}>
        <p>
          Greenfield Next.js app from a recipe. Scaffolds Next first (empty
          directory), then provisions Directus the same way as{" "}
          <code className="font-mono">setup</code>: local Compose, Railway, or an
          existing URL. Local still prompts for URL + static token after writing
          compose; Railway bootstraps admin credentials and writes{" "}
          <code className="font-mono">.env.local</code>.
        </p>
        <CodeBlock>{`npx @kurbo/dkit create blog my-blog
npx @kurbo/dkit create blog my-blog --directus-compose
npx @kurbo/dkit create blog my-blog --railway
npx @kurbo/dkit create --continue --url … --token …`}</CodeBlock>
      </DocsSection>
      <DocsSection id="setup" title="setup" icon={Terminal}>
        <p>
          Same Directus provisioning as create, but for an{" "}
          <strong>existing repo</strong> (current directory) — no Next/recipe
          scaffold.
        </p>
        <ul className="mb-4 list-disc space-y-2 pl-5">
          <li>
            <strong>Local</strong> — writes{" "}
            <code className="font-mono">docker/directus/compose.yaml</code>. Boot
            it yourself, then use the printed URL with a static admin token in{" "}
            <code className="font-mono">init</code> /{" "}
            <code className="font-mono">add</code>.
          </li>
          <li>
            <strong>Railway</strong> — installs the{" "}
            <a href="https://docs.railway.com/guides/cli">Railway CLI</a> if
            needed, runs <code className="font-mono">railway login</code>, then
            CLI-only provision (
            <code className="font-mono">init</code> /{" "}
            <code className="font-mono">deploy</code> /{" "}
            <code className="font-mono">domain</code>) — no Railway API token.
            Sets admin email/password from the project name, a random static
            token, and writes{" "}
            <code className="font-mono">DIRECTUS_URL</code> /{" "}
            <code className="font-mono">DIRECTUS_TOKEN</code> to{" "}
            <code className="font-mono">.env.local</code>. Duplicate project
            names re-prompt interactively, or auto-suffix{" "}
            <code className="font-mono">-1</code>,{" "}
            <code className="font-mono">-2</code>, … with{" "}
            <code className="font-mono">--yes</code>.
          </li>
        </ul>
        <CodeBlock>{`npx @kurbo/dkit setup
npx @kurbo/dkit setup --local
npx @kurbo/dkit setup --railway
npx @kurbo/dkit setup --railway --yes --name my-cms`}</CodeBlock>
      </DocsSection>
      <DocsSection id="init" title="init" icon={Terminal}>
        <p>
          Detects Next.js (or scaffolds), stores Directus connection and UI
          kit preference in <code className="font-mono">dkit.json</code>.
          Interactive init asks how to run Directus (local Compose, Railway, or
          existing URL) — same choices as{" "}
          <code className="font-mono">create</code> /{" "}
          <code className="font-mono">setup</code>. Railway writes{" "}
          <code className="font-mono">.env.local</code>; local still waits for
          URL + static token after compose.
        </p>
        <CodeBlock>{`npx @kurbo/dkit init
npx @kurbo/dkit init --railway
npx @kurbo/dkit init --url http://localhost:8010 --token <token>
npx @kurbo/dkit init --yes --url … --token … --ui shadcn
npx @kurbo/dkit init --multilocale --locale-adapter next-intl --yes --url … --token …`}</CodeBlock>
        <p>
          Interactive init can enable <code className="font-mono">multilocale</code>,
          set <code className="font-mono">defaultLocale</code>, and choose a
          locale adapter (<code className="font-mono">none</code> |{" "}
          <code className="font-mono">next-intl</code> |{" "}
          <code className="font-mono">i18next</code> |{" "}
          <code className="font-mono">custom</code>). That writes{" "}
          <code className="font-mono">lib/dkit/locale.ts</code> for content
          queries. Details:{" "}
          <a href="/docs/localization/">Localization</a>.
        </p>
      </DocsSection>

      <DocsSection id="add" title="add" icon={Plus}>
        <p>
          Applies schema and access, installs TypeScript services as{" "}
          <code className="font-mono">lib/dkit/&lt;module&gt;.ts</code>, and
          copies selected UI components. Pass a <em>module</em> id or a single{" "}
          <em>component</em> id. Optional Directus flows apply automatically;
          sample seed only with <code className="font-mono">--seed</code>. UI
          kit comes from <code className="font-mono">uiAdapter</code>.
        </p>
        <CodeBlock>{`# Module — interactive multi-select (defaults pre-selected)
npx @kurbo/dkit add blog
npx @kurbo/dkit add blog --seed

# One component — installs the module first if needed
npx @kurbo/dkit add blog-list-cards
npx @kurbo/dkit add blog-detail

# Non-interactive picks
npx @kurbo/dkit add blog --with blog-list-cards,blog-detail
npx @kurbo/dkit add blog --template list=blog-list-cards
npx @kurbo/dkit add blog --yes --path /blog --prefix dkit_

npx @kurbo/dkit add blog --schema-only
npx @kurbo/dkit add blog --dry-run`}</CodeBlock>
        <p>
          Interactive module installs ask which components to copy (defaults
          checked), then collection prefix. Base path and page scaffolding run
          only for components that declare <code className="font-mono">route</code>{" "}
          (<code className="font-mono">index</code> /{" "}
          <code className="font-mono">slug</code> /{" "}
          <code className="font-mono">static</code>).{" "}
          <code className="font-mono">--yes</code> skips prompts and installs
          the default components.
        </p>
      </DocsSection>

      <DocsSection id="deploy" title="deploy" icon={Terminal}>
        <p>
          Deploy the Next frontend to{" "}
          <strong>Railway</strong> (separate from Directus). Uses the Railway
          API + source upload — set{" "}
          <code className="font-mono">RAILWAY_TOKEN</code> or run{" "}
          <code className="font-mono">railway login</code> once so a session
          token exists. Reads/writes{" "}
          <code className="font-mono">dkit.json</code>{" "}
          <code className="font-mono">host.services.web</code> (CMS stays in{" "}
          <code className="font-mono">host.services.directus</code>). Syncs{" "}
          <code className="font-mono">DIRECTUS_*</code> from{" "}
          <code className="font-mono">.env.local</code> onto the web service.
        </p>
        <CodeBlock>{`npx @kurbo/dkit deploy
npx @kurbo/dkit deploy --yes
npx @kurbo/dkit deploy --name my-site`}</CodeBlock>
      </DocsSection>

      <DocsSection id="list" title="list" icon={List}>
        <p>
          Prints registry modules, slots, and components. Premium items show a
          Premium badge.
        </p>
        <CodeBlock>{`npx @kurbo/dkit list`}</CodeBlock>
      </DocsSection>

      <DocsSection id="login" title="login" icon={Terminal}>
        <p>
          Saves a premium license key for private registry installs (
          <a href="/docs/premium/">Premium modules</a>). Also accepts{" "}
          <code className="font-mono">DKIT_LICENSE_KEY</code> /
          <code className="font-mono">DKIT_REGISTRY_API</code>.
        </p>
        <CodeBlock>{`npx @kurbo/dkit login
npx @kurbo/dkit login --key dkit_…
npx @kurbo/dkit login --logout
npx @kurbo/dkit license recover
npx @kurbo/dkit add page-builder --seed`}</CodeBlock>
      </DocsSection>

      <DocsSection id="doctor" title="doctor" icon={Stethoscope}>
        <p>
          Checks project config and Directus connectivity before you apply
          modules.
        </p>
        <CodeBlock>{`npx @kurbo/dkit doctor`}</CodeBlock>
      </DocsSection>
    </DocsPage>
    </>
  );
}
