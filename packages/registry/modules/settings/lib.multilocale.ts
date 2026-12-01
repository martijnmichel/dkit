import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readSingleton,
} from "@/lib/dkit/client";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { pickTranslation, resolveLocale } from "@/lib/dkit/i18n";
import type {
  BuildSiteMetadataOptions,
  GetSettingsOptions,
  SiteMetadata,
  SiteSettings,
  SiteSettingsRow,
  SiteSocialLink,
  SiteSocialPlatform,
} from "./types.multilocale";

export type {
  BuildSiteMetadataOptions,
  DirectusFileRef,
  GetSettingsOptions,
  SiteFeatureFlags,
  SiteMetadata,
  SiteSettings,
  SiteSettingsRow,
  SiteSettingsTranslation,
  SiteSocialLink,
  SiteSocialPlatform,
} from "./types.multilocale";

function flattenSettings(row: SiteSettingsRow, locale: string): SiteSettings {
  const trans = pickTranslation(row.translations, locale);
  // Settings singleton: fall back per-field to defaultLocale so chrome never blanks
  const defaultTrans =
    locale !== defaultLocale
      ? pickTranslation(row.translations, defaultLocale)
      : undefined;

  return {
    id: row.id,
    site_name: trans?.site_name ?? defaultTrans?.site_name ?? "",
    tagline: trans?.tagline ?? defaultTrans?.tagline ?? null,
    logo: row.logo,
    favicon: row.favicon,
    og_image: row.og_image,
    contact_email: row.contact_email ?? null,
    social_links: row.social_links,
    maintenance_mode: row.maintenance_mode ?? null,
    feature_flags: row.feature_flags,
  };
}

const SETTINGS_FIELDS = [
  "id",
  "logo",
  "favicon",
  "og_image",
  "contact_email",
  "social_links",
  "maintenance_mode",
  "feature_flags",
  { translations: ["id", "languages_code", "site_name", "tagline"] },
] as const;

export const SOCIAL_PLATFORM_LABELS: Record<SiteSocialPlatform, string> = {
  x: "X",
  github: "GitHub",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  facebook: "Facebook",
  youtube: "YouTube",
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  discord: "Discord",
  tiktok: "TikTok",
  threads: "Threads",
  email: "Email",
  website: "Website",
  other: "Link",
};

export async function getSettings(
  _options: GetSettingsOptions = {},
): Promise<SiteSettings | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.site_settings) {
    dkitQueryFailed(
      "collections.site_settings missing — re-run `dkit add settings`",
    );
    return null;
  }
  const locale = await resolveLocale(_options.locale);
  try {
    const row = await client.request(
      readSingleton(collections.site_settings, { fields: [...SETTINGS_FIELDS] }),
    );
    return row ? flattenSettings(row as SiteSettingsRow, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getSettings failed`, err);
    return null;
  }
}

export async function getSetting<K extends keyof SiteSettings>(
  key: K,
  options: GetSettingsOptions = {},
): Promise<SiteSettings[K] | undefined> {
  const row = await getSettings(options);
  return row?.[key];
}

export async function isFeatureEnabled(flag: string): Promise<boolean> {
  const row = await getSettings();
  return Boolean(row?.feature_flags?.[flag]);
}

export async function isMaintenanceMode(): Promise<boolean> {
  const row = await getSettings();
  return Boolean(row?.maintenance_mode);
}

export function siteLogoUrl(
  settings: SiteSettings | null | undefined,
): string | null {
  if (!settings) return null;
  const id = directusFileId(settings.logo);
  return id ? directusAssetUrl(id) : null;
}

export function siteFaviconUrl(
  settings: SiteSettings | null | undefined,
): string | null {
  if (!settings) return null;
  const id =
    directusFileId(settings.favicon) ?? directusFileId(settings.logo);
  return id ? directusAssetUrl(id) : null;
}

export function siteOgImageUrl(
  settings: SiteSettings | null | undefined,
): string | null {
  if (!settings) return null;
  const id =
    directusFileId(settings.og_image) ?? directusFileId(settings.logo);
  return id ? directusAssetUrl(id) : null;
}

export function siteSocialLinks(
  settings: SiteSettings | null | undefined,
): SiteSocialLink[] {
  const rows = settings?.social_links;
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row): row is SiteSocialLink =>
      Boolean(row?.platform && typeof row.href === "string" && row.href.trim()),
  );
}

export function socialLinkLabel(link: SiteSocialLink): string {
  const o = link.label?.trim();
  if (o) return o;
  return SOCIAL_PLATFORM_LABELS[link.platform] ?? SOCIAL_PLATFORM_LABELS.other;
}

export function isExternalSocialHref(href: string): boolean {
  return (
    /^https?:\/\//i.test(href) ||
    href.startsWith("//") ||
    href.startsWith("mailto:")
  );
}

export function socialLinkProps(link: SiteSocialLink): {
  href: string;
  target?: "_blank";
  rel?: string;
  "aria-label": string;
} {
  const ext = isExternalSocialHref(link.href);
  return {
    href: link.href,
    "aria-label": socialLinkLabel(link),
    ...(ext && !link.href.startsWith("mailto:")
      ? { target: "_blank" as const, rel: "noopener noreferrer" }
      : {}),
  };
}

function resolveSiteUrl(explicit?: string): string | undefined {
  const raw =
    explicit ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.NUXT_PUBLIC_SITE_URL ||
    undefined;
  return raw?.replace(/\/$/, "") || undefined;
}

function joinSiteUrl(siteUrl: string | undefined, p = "/"): string | undefined {
  if (!siteUrl) return undefined;
  if (!p || p === "/") return `${siteUrl}/`;
  const n = p.startsWith("/") ? p : `/${p}`;
  return `${siteUrl}${n}`;
}

export function buildSiteMetadata(
  settings: SiteSettings | null | undefined,
  options: BuildSiteMetadataOptions = {},
): SiteMetadata {
  const siteName = settings?.site_name?.trim() || "Site";
  const description =
    options.description === null
      ? undefined
      : options.description?.trim() || settings?.tagline?.trim() || undefined;
  const pageTitle = options.title?.trim() || siteName;
  const ogTitle = options.absoluteTitle
    ? pageTitle
    : options.title
      ? `${pageTitle} — ${siteName}`
      : siteName;
  const siteUrl = resolveSiteUrl(options.siteUrl);
  const canonical = joinSiteUrl(siteUrl, options.path ?? "/");
  const favicon = siteFaviconUrl(settings) ?? undefined;
  const ogImage = siteOgImageUrl(settings);
  const images = ogImage ? [{ url: ogImage }] : undefined;
  const twitterImages = ogImage ? [ogImage] : undefined;
  return {
    title: options.absoluteTitle ? { absolute: pageTitle } : pageTitle,
    ...(description ? { description } : {}),
    ...(favicon ? { icons: { icon: favicon } } : {}),
    ...(canonical ? { alternates: { canonical } } : {}),
    openGraph: {
      title: ogTitle,
      ...(description ? { description } : {}),
      ...(canonical ? { url: canonical } : {}),
      siteName,
      type: options.type ?? "website",
      ...(images ? { images } : {}),
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title: ogTitle,
      ...(description ? { description } : {}),
      ...(twitterImages ? { images: twitterImages } : {}),
    },
    ...(options.noIndex
      ? { robots: { index: false, follow: false } }
      : { robots: { index: true, follow: true } }),
  };
}

export async function getSiteMetadata(
  options: BuildSiteMetadataOptions & { locale?: string } = {},
): Promise<SiteMetadata> {
  const settings = await getSettings({ locale: options.locale });
  return buildSiteMetadata(settings, options);
}
