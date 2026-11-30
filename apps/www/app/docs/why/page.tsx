import { DocsPage, DocsSection } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import { Button } from "@/components/ui/button";
import { WHY_SECTIONS } from "@/lib/why";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { Compass } from "lucide-react";

const TITLE = "Why dkit";
const META_DESCRIPTION =
  "Why use dkit with Directus and Next.js — and what you get when you install a module.";
const LEDE =
  "Building a Directus + Next app means setting up collections, permissions, fetch helpers, and UI. dkit installs all of that into your repo.";
const PATH = "/docs/why/";

export const metadata = pageMetadata({
  title: TITLE,
  description: META_DESCRIPTION,
  path: PATH,
});

export default function WhyPage() {
  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({
            title: TITLE,
            description: META_DESCRIPTION,
            path: PATH,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: TITLE, path: PATH },
          ]),
        ]}
      />
      <DocsPage
        title={TITLE}
        description={LEDE}
        icon={Compass}
        toc={WHY_SECTIONS.map((s) => ({ id: s.id, label: s.title }))}
      >
        {WHY_SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <DocsSection
              key={section.id}
              id={section.id}
              title={section.title}
              icon={Icon}
            >
              {section.paragraphs.map((p, i) => (
                <p key={`${section.id}-p-${i}`}>{p}</p>
              ))}
              <ul className="list-disc space-y-2 pl-5">
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <div className="pt-1">
                <Button asChild variant="outline">
                  <a href={section.nextHref}>{section.nextLabel}</a>
                </Button>
              </div>
            </DocsSection>
          );
        })}
      </DocsPage>
    </>
  );
}
