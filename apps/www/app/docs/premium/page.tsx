import { CodeBlock } from "@/components/code-block";
import { DocsPage, DocsSection } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import {
  breadcrumbJsonLd,
  pageMetadata,
  SITE,
  webPageJsonLd,
} from "@/lib/seo";
import { Sparkles } from "lucide-react";

const TITLE = "Premium modules";
const DESCRIPTION =
  "Open-core licensing: free MIT modules stay public; commercial modules install from the private registry after a one-time purchase.";
const PATH = "/docs/premium/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default function PremiumDocsPage() {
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
        title={TITLE}
        description={DESCRIPTION}
        icon={Sparkles}
        toc={[
          { id: "open-core", label: "Open core" },
          { id: "page-builder", label: "Page builder" },
          { id: "ui-pro", label: "Premium UI" },
        ]}
      >
        <DocsSection id="open-core" title="Open core">
          <p>
            The public{" "}
            <a href={SITE.github} rel="noopener noreferrer">
              dkit repository
            </a>{" "}
            and npm package <code>@kurbo/dkit</code> remain MIT for the CLI and
            free modules. Premium modules (starting with{" "}
            <a href="/docs/modules/page-builder/">page-builder</a>) use a
            commercial license and are not shipped in the public vendor
            registry.
          </p>
        </DocsSection>

        <DocsSection id="page-builder" title="Page builder — $99">
          <p>
            One-time purchase unlocks <code>page-builder</code> and{" "}
            <code>page-renderer</code> forever for your license. Buy on the{" "}
            <a href="/docs/modules/page-builder/">module page</a>, then:
          </p>
          <CodeBlock>{`dkit login
dkit add page-builder --seed`}</CodeBlock>
        </DocsSection>

        <DocsSection id="ui-pro" title="Premium UI on free modules">
          <p>
            Later Pro blocks (product <code>ui-pro</code>) can attach to free
            schemas — for example a <code>blog-hero</code> block while{" "}
            <code>blog-list</code> stays free. See{" "}
            <a href="/docs/premium/ui-pro/">authoring premium UI blocks</a>.
          </p>
        </DocsSection>
      </DocsPage>
    </>
  );
}
