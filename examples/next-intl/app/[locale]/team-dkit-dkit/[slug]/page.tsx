import { setRequestLocale } from "next-intl/server";
import { TeamDetail } from "@/components/dkit/team/detail";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <TeamDetail slug={slug} />;
}
