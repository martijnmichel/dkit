import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { HomeSections } from "../_components/home-sections";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");

  return (
    <>
      <main className="container mx-auto px-6 py-16">
        <div className="dkit-shell--narrow">
          <h1 className="font-serif text-4xl tracking-tight text-stone-900">
            {t("title")}
          </h1>
          <p className="mt-3 text-stone-500">{t("description")}</p>
          <p className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/blog"
              className="text-sm font-medium text-teal-800 underline-offset-4 hover:underline"
            >
              {t("openBlog")}
            </Link>
          </p>
        </div>
      </main>
      <HomeSections />
    </>
  );
}
