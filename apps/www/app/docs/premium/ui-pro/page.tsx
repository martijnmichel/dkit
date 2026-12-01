import { CodeBlock } from "@/components/code-block";
import { DocsPage, DocsSection } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { Blocks } from "lucide-react";

const TITLE = "Authoring premium UI blocks";
const DESCRIPTION =
  "How free-schema modules gain Pro UI components (ui-pro) without gating the data model.";
const PATH = "/docs/premium/ui-pro/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default function UiProAuthoringPage() {
  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: "Premium", path: "/docs/premium/" },
            { name: TITLE, path: PATH },
          ]),
        ]}
      />
      <DocsPage
        title={TITLE}
        description={DESCRIPTION}
        icon={Blocks}
        toc={[
          { id: "pattern", label: "Pattern" },
          { id: "schema", label: "Schema rule" },
          { id: "install", label: "Consumer install" },
        ]}
      >
        <DocsSection id="pattern" title="Pattern">
          <ul>
            <li>
              Keep the module schema + lib in the public MIT registry (e.g.{" "}
              <code>blog</code>).
            </li>
            <li>
              Ship default UI free (<code>blog-list</code>,{" "}
              <code>blog-detail</code>).
            </li>
            <li>
              Add polished blocks only under{" "}
              <code>packages/registry-premium/blocks/…</code> with:
            </li>
          </ul>
          <CodeBlock>{`{
  "type": "dkit:block",
  "id": "blog-hero",
  "access": {
    "tier": "premium",
    "product": "ui-pro",
    "priceUsd": 149
  },
  "registryDependencies": ["blog"],
  "slot": "hero"
}`}</CodeBlock>
        </DocsSection>

        <DocsSection id="schema" title="Schema rule">
          <p>
            Prefer zero new required fields. Pro UI should call existing helpers
            such as <code>getBlogPosts</code>. If you need extras (
            <code>hero_image</code>, <code>featured</code>), either:
          </p>
          <ol>
            <li>
              Add optional fields to the free schema (free UI ignores them), or
            </li>
            <li>
              Ship a tiny companion schema overlay with the premium block
              install.
            </li>
          </ol>
        </DocsSection>

        <DocsSection id="install" title="Consumer install">
          <CodeBlock>{`dkit add blog
dkit login
dkit add blog-hero`}</CodeBlock>
          <p>
            The CLI ensures free <code>registryDependencies</code> first, then
            downloads the Pro block tarball with your <code>ui-pro</code>{" "}
            license.
          </p>
        </DocsSection>
      </DocsPage>
    </>
  );
}
