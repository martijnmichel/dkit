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
  "Free modules stay MIT. Premium modules install from the private registry after a one-time purchase.";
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
          { id: "license", label: "License key" },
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
            <code>page-renderer</code>. Buy on the{" "}
            <a href="/docs/modules/page-builder/">module page</a>, then:
          </p>
          <CodeBlock>{`npx @kurbo/dkit login
npx @kurbo/dkit add page-builder --seed`}</CodeBlock>
        </DocsSection>

        <DocsSection id="license" title="License key">
          <p>
            After checkout, your key is shown on the success page and emailed to
            the address you used to pay. Save it, then:
          </p>
          <CodeBlock>{`npx @kurbo/dkit login --key dkit_…`}</CodeBlock>
          <p>
            Lost the key? Recover it to that same email (the CLI never prints
            the key):
          </p>
          <CodeBlock>{`npx @kurbo/dkit license recover`}</CodeBlock>
        </DocsSection>

        <DocsSection id="ui-pro" title="Premium UI on free modules">
          <p>
            Some free modules can gain Pro UI blocks (product{" "}
            <code>ui-pro</code>) — for example a <code>blog-hero</code> while{" "}
            <code>blog-list</code> stays free. See{" "}
            <a href="/docs/premium/ui-pro/">authoring premium UI blocks</a>.
          </p>
        </DocsSection>
      </DocsPage>
    </>
  );
}
