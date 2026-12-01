import { setRequestLocale } from "next-intl/server";
import { TestimonialsListCards } from "@/components/dkit/testimonials/list-cards";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <main className="container py-16">
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">Testimonials</h1>
      <TestimonialsListCards />
    </main>
  );
}
