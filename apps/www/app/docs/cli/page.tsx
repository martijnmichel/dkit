import { CodeBlock } from "@/components/code-block";
import { DocsPage, DocsSection } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { List, Plus, Stethoscope, Terminal } from "lucide-react";

const TITLE = "CLI reference";
const DESCRIPTION =
  "Commander flags plus interactive prompts. Use --yes for non-interactive CI.";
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
        { id: "init", label: "init" },
        { id: "add", label: "add" },
        { id: "list", label: "list" },
        { id: "login", label: "login" },
        { id: "doctor", label: "doctor" },
      ]}
    >
      <DocsSection id="init" title="dkit init" icon={Terminal}>
        <p>
          Detects Next.js (or scaffolds), stores Directus connection and UI
          kit preference in <code className="font-mono">dkit.json</code>.
        </p>
        <CodeBlock>{`dkit init
dkit init --url http://localhost:8010 --token <token>
dkit init --yes --url … --token … --ui shadcn
dkit init --multilocale --locale-adapter next-intl --yes --url … --token …`}</CodeBlock>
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

      <DocsSection id="add" title="dkit add" icon={Plus}>
        <p>
          Applies schema and access, installs TypeScript services as{" "}
          <code className="font-mono">lib/dkit/&lt;module&gt;.ts</code>, and
          copies selected UI components. Pass a <em>module</em> id or a single{" "}
          <em>component</em> id. Optional Directus flows apply automatically;
          sample seed only with <code className="font-mono">--seed</code>. UI
          kit comes from <code className="font-mono">uiAdapter</code>.
        </p>
        <CodeBlock>{`# Module — interactive multi-select (defaults pre-selected)
dkit add blog
dkit add blog --seed

# One component — installs the module first if needed
dkit add blog-list-cards
dkit add blog-detail

# Non-interactive picks
dkit add blog --with blog-list-cards,blog-detail
dkit add blog --template list=blog-list-cards
dkit add blog --yes --path /blog --prefix dkit_

dkit add blog --schema-only
dkit add blog --dry-run`}</CodeBlock>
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

      <DocsSection id="list" title="dkit list" icon={List}>
        <p>
          Prints registry modules, slots, and components. Premium items show a
          Pro badge.
        </p>
        <CodeBlock>{`dkit list`}</CodeBlock>
      </DocsSection>

      <DocsSection id="login" title="dkit login" icon={Terminal}>
        <p>
          Saves a premium license key for private registry installs (
          <a href="/docs/premium/">Premium modules</a>). Also accepts{" "}
          <code className="font-mono">DKIT_LICENSE_KEY</code> /
          <code className="font-mono">DKIT_REGISTRY_API</code>.
        </p>
        <CodeBlock>{`dkit login
dkit login --key dkit_…
dkit login --logout
dkit license recover
dkit add page-builder --seed`}</CodeBlock>
      </DocsSection>

      <DocsSection id="doctor" title="dkit doctor" icon={Stethoscope}>
        <p>
          Checks project config and Directus connectivity before you apply
          modules.
        </p>
        <CodeBlock>{`dkit doctor`}</CodeBlock>
      </DocsSection>
    </DocsPage>
    </>
  );
}
