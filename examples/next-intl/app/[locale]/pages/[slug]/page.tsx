import { setRequestLocale } from "next-intl/server";
import { Detail, installed } from "@/components/dkit/pages";

export default async function DkitPagesPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (!installed) {
    return <p>Run <code>dkit add pages</code> to install UI.</p>;
  }
  const basePath = `/${locale}/pages`;
  return <Detail slug={slug} basePath={basePath} />;
}
