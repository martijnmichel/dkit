import { DocsMarkdown } from "@/components/docs-markdown";
import { DocsPage } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import { loadDocsGuide } from "@/lib/docs-content";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { Terminal } from "lucide-react";

const PATH = "/docs/directus-cli/";
const guide = loadDocsGuide("directus-cli");

export const metadata = pageMetadata({
  title: guide.title,
  description: guide.description,
  path: PATH,
});

const FAQ = [
  {
    question: "Is dkit the official Directus CLI?",
    answer:
      "No. Environment sync is @directus/cli / d6s. Project templates are directus-template-cli. dkit is maintained separately for Next.js + Directus modules.",
  },
  {
    question: "Can I use dkit on an existing Next.js app?",
    answer:
      "Yes. Point dkit init at your Directus URL and admin token, then dkit add for each module.",
  },
  {
    question: "Does dkit replace d6s?",
    answer:
      "No. dkit add applies that module’s schema and policies. Use d6s for full-instance environment sync.",
  },
  {
    question: "How is dkit different from template-cli?",
    answer:
      "Template CLI gives you a full starter. dkit installs pieces into the repo and Directus project you already have.",
  },
  {
    question: "How many templates does template-cli ship?",
    answer:
      "A handful in directus-labs/starters (blank, cms, cms-i18n, help-center, simple-crm, simple-ecommerce). Extra templates are BYO via GitHub URL.",
  },
] as const;

function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export default function DirectusCliPage() {
  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({
            title: guide.title,
            description: guide.description,
            path: PATH,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: "Directus CLI", path: PATH },
          ]),
          faqJsonLd(),
          {
            "@context": "https://schema.org",
            "@type": "TechArticle",
            headline: guide.title,
            description: guide.description,
            url: absoluteUrl(PATH),
            inLanguage: "en",
          },
        ]}
      />
      <DocsPage
        title={guide.heading ?? guide.title}
        description={guide.description}
        icon={Terminal}
        toc={guide.toc}
      >
        <DocsMarkdown source={guide.body} />
      </DocsPage>
    </>
  );
}
