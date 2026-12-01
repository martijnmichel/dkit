import { setRequestLocale } from "next-intl/server";
import { PageDetail } from "@/components/dkit/pages/page-detail";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <PageDetail slug={slug} />;
}
