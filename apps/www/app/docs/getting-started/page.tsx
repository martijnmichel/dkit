import { CodeBlock } from "@/components/code-block";
import { DocsPage, DocsSection } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { CheckCircle2, PackagePlus, Rocket, Sparkles } from "lucide-react";

const TITLE = "Getting started";
const DESCRIPTION =
  "Create a stock Next.js site from a recipe, or wire dkit into an existing app and add modules.";
const PATH = "/docs/getting-started/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default function GettingStartedPage() {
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
        title="Getting started"
        description={DESCRIPTION}
        icon={Rocket}
      toc={[
        { id: "prereqs", label: "Prerequisites" },
        { id: "create", label: "Create (recipes)" },
        { id: "setup", label: "Setup Directus" },
        { id: "init", label: "Init" },
        { id: "multilocale", label: "Multilocale" },
        { id: "add", label: "Add a module" },
        { id: "next", label: "What you get" },
      ]}
    >
      <DocsSection id="prereqs" title="Prerequisites" icon={CheckCircle2}>
        <ul className="list-disc space-y-2 pl-5">
          <li>Node 20+</li>
          <li>
            Directus <strong>11+</strong> (12.2+ recommended for additive schema
            merge)
          </li>
          <li>
            A <strong>static admin token</strong> — created for you on Railway
            setup, or from Directus (User → Token) for local / existing instances
          </li>
        </ul>
      </DocsSection>

      <DocsSection id="create" title="Create from a recipe" icon={PackagePlus}>
        <p>
          For a new project,{" "}
          <code className="font-mono">dkit create</code> scaffolds Next.js
          first, then asks how to run Directus (local Docker Compose, Railway, or
          an existing URL), installs a curated module set, and overlays an
          SEO-ready shadcn site. You own every file.
        </p>
        <ul className="mb-4 list-disc space-y-2 pl-5">
          <li>
            <strong>Local</strong> — writes{" "}
            <code className="font-mono">docker/directus/compose.yaml</code>, then
            waits for your Directus URL + static token (boot compose first).
          </li>
          <li>
            <strong>Railway</strong> — installs the Railway CLI if needed,{" "}
            <code className="font-mono">railway login</code>, provisions Directus,
            creates admin + static token, writes{" "}
            <code className="font-mono">.env.local</code>. If the project name
            already exists, the CLI re-asks (or auto-suffixes{" "}
            <code className="font-mono">-1</code>,{" "}
            <code className="font-mono">-2</code>, … with{" "}
            <code className="font-mono">--yes</code>).
          </li>
          <li>
            <strong>Existing URL</strong> — paste URL + token and continue.
          </li>
        </ul>
        <CodeBlock>{`npx @kurbo/dkit create blog my-blog
npx @kurbo/dkit create blog my-blog --railway
npx @kurbo/dkit create blog my-blog --directus-compose
# local: docker compose -f docker/directus/compose.yaml up -d
# if schema was deferred (no token yet):
# npx @kurbo/dkit create --continue --url http://localhost:8010 --token <token>`}</CodeBlock>
        <p>
          Free recipes: <code className="font-mono">blog</code>,{" "}
          <code className="font-mono">business</code>,{" "}
          <code className="font-mono">artist</code>,{" "}
          <code className="font-mono">influencer</code>. Premium:{" "}
          <code className="font-mono">restaurant</code>. List them with{" "}
          <code className="font-mono">npx @kurbo/dkit list</code>.
        </p>
      </DocsSection>

      <DocsSection id="setup" title="Setup Directus in a repo" icon={Sparkles}>
        <p>
          Already have a Next.js app?{" "}
          <code className="font-mono">dkit setup</code> runs the same Directus
          provisioning as create (local Compose or Railway) inside the current
          directory — no recipe scaffold. Railway writes{" "}
          <code className="font-mono">DIRECTUS_URL</code> /{" "}
          <code className="font-mono">DIRECTUS_TOKEN</code> to{" "}
          <code className="font-mono">.env.local</code>. Then{" "}
          <code className="font-mono">dkit init</code> /{" "}
          <code className="font-mono">dkit add</code> as usual.
        </p>
        <CodeBlock>{`npx @kurbo/dkit setup
npx @kurbo/dkit setup --local
npx @kurbo/dkit setup --railway
npx @kurbo/dkit setup --railway --yes --name my-cms`}</CodeBlock>
      </DocsSection>

      <DocsSection id="init" title="Init an existing app" icon={Sparkles}>
        <p>
          <code className="font-mono">dkit init</code> detects Next.js, or
          scaffolds one if the folder is empty. It asks how to run Directus
          (local Compose, Railway, or existing URL) — same as create/setup —
          then writes <code className="font-mono">dkit.json</code> with your
          connection and UI kit. Or pass{" "}
          <code className="font-mono">--url</code> /{" "}
          <code className="font-mono">--token</code> when you already have them.
        </p>
        <CodeBlock>{`npx @kurbo/dkit init
npx @kurbo/dkit init --railway
npx @kurbo/dkit init --url http://localhost:8010 --token <token>`}</CodeBlock>
      </DocsSection>

      <DocsSection id="multilocale" title="Multilocale (optional)" icon={Sparkles}>
        <p>
          During init you can enable <strong>multilocale</strong>. When on,{" "}
          <code className="font-mono">dkit add</code> installs Directus
          built-in content translations (a shared <code className="font-mono">languages</code>{" "}
          collection plus <code className="font-mono">*_translations</code>{" "}
          tables). Treat the flag as locked after the first schema apply.
        </p>
        <p>
          Pick a <strong>locale adapter</strong> so services resolve the
          request locale without coupling UI blocks to an i18n library:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <code className="font-mono">none</code> — always{" "}
            <code className="font-mono">defaultLocale</code>
          </li>
          <li>
            <code className="font-mono">next-intl</code> —{" "}
            <code className="font-mono">getLocale()</code> from{" "}
            <code className="font-mono">next-intl/server</code>
          </li>
          <li>
            <code className="font-mono">i18next</code> /{" "}
            <code className="font-mono">custom</code> — editable stub in{" "}
            <code className="font-mono">lib/dkit/locale.ts</code>
          </li>
        </ul>
        <CodeBlock>{`npx @kurbo/dkit init --multilocale --locale-adapter next-intl --yes --url … --token …`}</CodeBlock>
        <p>
          Full guide:{" "}
          <a href="/docs/localization/">Localization</a> (adapters, schema,
          services, inbox).
        </p>
      </DocsSection>

      <DocsSection id="add" title="Add a module" icon={PackagePlus}>
        <p>
          Pick a module from the{" "}
          <a href="/docs/modules/">module directory</a>, then install schema,
          access, and UI in one command:
        </p>
        <CodeBlock>{`npx @kurbo/dkit add blog --seed`}</CodeBlock>
        <p>
          Interactive mode asks for a collection prefix and route base path.
          Use <code className="font-mono">--yes</code> for CI.
        </p>
        <Button asChild variant="outline">
          <a href="/docs/cli/">CLI reference →</a>
        </Button>
      </DocsSection>

      <DocsSection id="next" title="What you get" icon={CheckCircle2}>
        <ul className="list-disc space-y-2 pl-5">
          <li>Collections, relations, and policies on Directus</li>
          <li>
            Owned files under <code className="font-mono">lib/dkit/</code> and{" "}
            <code className="font-mono">components/dkit/</code>
          </li>
          <li>
            Optional seed data so list/detail UI works immediately (
            <code className="font-mono">--seed</code>)
          </li>
        </ul>
        <p>
          UI kits and themes: <a href="/docs/ui-kits/">UI kits</a>. Agent
          tooling: <a href="/docs/mcp/">MCP server</a>.
        </p>
      </DocsSection>
    </DocsPage>
    </>
  );
}
