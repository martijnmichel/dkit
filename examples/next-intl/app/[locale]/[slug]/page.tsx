import { setRequestLocale } from "next-intl/server";
import { Renderer, installed } from "@/components/dkit/page-builder";

export default async function DkitPageBuilderPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (!installed) {
    return <p>Run <code>dkit add page-builder</code> to install UI.</p>;
  }
  const basePath = `/${locale}`;
  return <Renderer slug={slug} basePath={basePath} />;
}
