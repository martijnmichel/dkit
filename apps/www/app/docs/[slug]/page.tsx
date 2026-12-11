import { DocsMarkdown } from "@/components/docs-markdown";
import { DocsPage } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import { listDocsGuides, loadDocsGuide } from "@/lib/docs-content";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { Terminal } from "lucide-react";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return listDocsGuides().map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const guides = listDocsGuides();
  if (!guides.some((g) => g.slug === slug)) {
    return { title: "Not found" };
  }

  const guide = loadDocsGuide(slug);
  const path = `/docs/${slug}/`;

  return pageMetadata({
    title: guide.title,
    description: guide.description,
    path,
    type: "article",
    /** Per-guide OG from `app/docs/[slug]/opengraph-image.tsx` (relative; metadataBase resolves). */
    image: `/docs/${slug}/opengraph-image`,
    keywords: guide.keywords,
  });
}

export default async function DocsGuidePage({ params }: PageProps) {
  const { slug } = await params;
  if (!listDocsGuides().some((g) => g.slug === slug)) {
    notFound();
  }

  const guide = loadDocsGuide(slug);
  const path = `/docs/${slug}/`;

  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({
            title: guide.title,
            description: guide.description,
            path,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: guide.heading ?? guide.title, path },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "TechArticle",
            headline: guide.title,
            description: guide.description,
            url: absoluteUrl(path),
            inLanguage: "en",
            image: absoluteUrl(`/docs/${slug}/opengraph-image`).replace(
              /\/$/,
              "",
            ),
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
