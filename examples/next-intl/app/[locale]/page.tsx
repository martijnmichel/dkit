import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="font-serif text-4xl tracking-tight text-stone-900">
        {t("title")}
      </h1>
      <p className="mt-3 text-stone-500">{t("description")}</p>
      <p className="mt-6 text-sm text-stone-500">{t("setup")}</p>
      <pre className="mt-3 overflow-auto rounded-2xl bg-stone-900 p-5 text-sm leading-relaxed text-stone-100">{`pnpm directus:up
export DIRECTUS_TOKEN=<static-admin-token>

pnpm example:next-intl:setup
pnpm example:next-intl:dev

# http://localhost:3003/en-US/blog
# http://localhost:3003/nl-NL/blog`}</pre>
      <p className="mt-8">
        <Link
          href="/blog"
          className="text-sm font-medium text-teal-800 underline-offset-4 hover:underline"
        >
          {t("openBlog")}
        </Link>
      </p>
    </main>
  );
}
