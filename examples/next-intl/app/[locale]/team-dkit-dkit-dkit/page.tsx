import { setRequestLocale } from "next-intl/server";
import { TeamList } from "@/components/dkit/team/list";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TeamList />;
}
