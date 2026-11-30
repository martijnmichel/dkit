import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { Fraunces, Geist } from "next/font/google";
import "../globals.css";
import { cn } from "@/lib/utils";
import { routing, type AppLocale } from "@/i18n/routing";
import { SiteShell } from "../_components/site-shell";
import { modules } from "@/lib/dkit/config";
import { getSiteMetadata } from "@/lib/dkit/settings";

const settingsInstalled = "settings" in modules;

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (settingsInstalled) {
    return getSiteMetadata({ path: `/${locale}` }) as Metadata;
  }
  return {
    title: "dkit example (Next.js + next-intl)",
    description: "Playground for testing dkit multilocales",
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={cn(display.variable, "font-sans", geist.variable)}
    >
      <body className="min-h-screen font-[family-name:var(--font-sans)] antialiased">
        <NextIntlClientProvider messages={messages}>
          <SiteShell>{children}</SiteShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
