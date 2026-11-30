import { setRequestLocale } from "next-intl/server";
import { FaqList } from "@/components/dkit/faq/list";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <main className="container py-16">
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">Faq</h1>
      <FaqList />
    </main>
  );
}
