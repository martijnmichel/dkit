import { setRequestLocale } from "next-intl/server";
import { PageRenderer } from "@/components/dkit/page-builder/page-renderer";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <PageRenderer slug={slug} />;
}
