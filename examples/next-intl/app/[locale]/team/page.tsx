import { setRequestLocale } from "next-intl/server";
import { TeamListCards } from "@/components/dkit/team/list-cards";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TeamListCards />;
}
