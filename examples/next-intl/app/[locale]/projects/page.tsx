import { setRequestLocale } from "next-intl/server";
import { ProjectList } from "@/components/dkit/projects/project-list";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ProjectList />;
}
