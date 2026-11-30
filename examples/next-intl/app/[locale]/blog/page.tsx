import { setRequestLocale } from "next-intl/server";
import { List, installed } from "@/components/dkit/blog";
import { SetupHint } from "../../_components/setup-hint";

export default async function BlogListPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  if (!installed) {
    return <SetupHint />;
  }

  // List → getBlogPosts() → getRequestLocale() → next-intl locale
  return <List basePath={`/${locale}/blog`} />;
}
