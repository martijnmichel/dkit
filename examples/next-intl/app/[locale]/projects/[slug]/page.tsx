import { setRequestLocale } from "next-intl/server";
import { Detail } from "@/components/dkit/projects";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <Detail slug={slug} />;
}
