import { setRequestLocale } from "next-intl/server";
import { ServiceList } from "@/components/dkit/services/service-list";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ServiceList />;
}
