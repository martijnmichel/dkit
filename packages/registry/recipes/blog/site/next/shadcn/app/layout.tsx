import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { SiteShell } from "@/components/site-shell";
import { JsonLd } from "@/components/json-ld";
import { siteMetadata, buildJsonLd } from "@/lib/seo";

/** Placeholders so `shadcn add font-*` can rewrite; create re-applies preset fonts after overlay. */
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });

export async function generateMetadata(): Promise<Metadata> {
  return (await siteMetadata("/")) as Metadata;
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jsonLd = await buildJsonLd();

  return (
    <html lang="en" className={cn(display.variable, sans.variable, "font-sans")}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <JsonLd data={jsonLd} />
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
