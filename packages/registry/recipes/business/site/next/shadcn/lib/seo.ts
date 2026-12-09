import type { Graph } from "schema-dts";
import { getSiteMetadata, getSettings } from "@/lib/dkit/settings";

export async function siteMetadata(path = "/") {
  return getSiteMetadata({ path });
}

/** Typed Schema.org JSON-LD (schema-dts — recommended in Next.js JSON-LD guide). */
export async function buildJsonLd(): Promise<Graph> {
  const settings = await getSettings();
  const name = settings?.site_name?.trim() || "Site";
  const description = settings?.tagline?.trim() || undefined;
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || undefined;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name,
        ...(description ? { description } : {}),
        ...(siteUrl ? { url: siteUrl } : {}),
      },
      {
        "@type": "WebSite",
        name,
        ...(siteUrl ? { url: siteUrl } : {}),
      },
    ],
  };
}

export const RECIPE_STATIC_PATHS = [
  "/",
  "/services",
  "/team",
  "/faq",
  "/testimonials",
  "/contact",
  "/pages",
] as const;
