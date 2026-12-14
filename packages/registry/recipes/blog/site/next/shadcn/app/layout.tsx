import type { ReactNode } from "react";
import type { Metadata } from "next";
import "./globals.css";
import { cn } from "@/lib/utils";
import { SiteShell } from "@/components/site-shell";
import { JsonLd } from "@/components/json-ld";
import { siteMetadata, buildJsonLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return (await siteMetadata("/")) as Metadata;
}

/** Fonts come from shadcn preset (`shadcn add font-*`) after create — not hardcoded here. */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const jsonLd = await buildJsonLd();

  return (
    <html lang="en" className={cn("font-sans")}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <JsonLd data={jsonLd} />
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
