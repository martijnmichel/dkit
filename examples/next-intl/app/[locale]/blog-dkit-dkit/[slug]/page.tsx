import { setRequestLocale } from "next-intl/server";
import { BlogDetail } from "@/components/dkit/blog/detail";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <BlogDetail slug={slug} />;
}
