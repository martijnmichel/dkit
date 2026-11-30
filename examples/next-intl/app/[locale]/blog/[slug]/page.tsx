import { setRequestLocale } from "next-intl/server";
import { Detail, installed } from "@/components/dkit/blog";

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  if (!installed) {
    return (
      <p className="mx-auto max-w-2xl px-6 py-16 text-stone-500">
        Run <code className="font-mono text-sm">dkit add blog</code> to install
        UI.
      </p>
    );
  }

  // Detail → getBlogPostBySlug → filters translations by locale
  return <Detail slug={slug} basePath={`/${locale}/blog`} />;
}
