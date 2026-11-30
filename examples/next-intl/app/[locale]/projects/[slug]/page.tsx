import { setRequestLocale } from "next-intl/server";
import { ProjectDetail } from "@/components/dkit/projects/project-detail";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <ProjectDetail slug={slug} />;
}
