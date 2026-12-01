import { setRequestLocale } from "next-intl/server";
import { BlogListCards } from "@/components/dkit/blog/list-cards";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <BlogListCards />;
}
