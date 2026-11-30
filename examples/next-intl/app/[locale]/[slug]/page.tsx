import { setRequestLocale } from "next-intl/server";
import { Renderer } from "@/components/dkit/page-builder";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <Renderer slug={slug} />;
}
