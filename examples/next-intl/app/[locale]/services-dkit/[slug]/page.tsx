import { setRequestLocale } from "next-intl/server";
import { ServiceDetail } from "@/components/dkit/services/service-detail";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <ServiceDetail slug={slug} />;
}
