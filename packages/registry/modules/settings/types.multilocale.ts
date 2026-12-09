export type DirectusFileRef = { id: string };

export type SiteSettingsTranslation = {
  id: number;
  site_settings_id?: string;
  languages_code?: string | { code?: string };
  site_name: string;
  tagline?: string | null;
};

export type SiteSocialPlatform =
  | "x" | "github" | "linkedin" | "instagram" | "facebook"
  | "youtube" | "bluesky" | "mastodon" | "discord" | "tiktok"
  | "threads" | "email" | "website" | "other";

export type SiteSocialLink = {
  platform: SiteSocialPlatform;
  href: string;
  label?: string | null;
};

export type SiteFeatureFlags = Record<string, boolean>;

/** Wire singleton shape (Directus / Schema when multilocales). */
export type SiteSettingsRow = {
  id: string;
  logo?: string | DirectusFileRef | null;
  favicon?: string | DirectusFileRef | null;
  og_image?: string | DirectusFileRef | null;
  contact_email?: string | null;
  social_links?: SiteSocialLink[] | null;
  maintenance_mode?: boolean | null;
  feature_flags?: SiteFeatureFlags | null;
  translations?: SiteSettingsTranslation[] | null;
};

export type SiteSettings = {
  id: string;
  site_name: string;
  tagline?: string | null;
  logo?: string | DirectusFileRef | null;
  favicon?: string | DirectusFileRef | null;
  og_image?: string | DirectusFileRef | null;
  contact_email?: string | null;
  social_links?: SiteSocialLink[] | null;
  maintenance_mode?: boolean | null;
  feature_flags?: SiteFeatureFlags | null;
};

export type GetSettingsOptions = {
  /** Ignored — settings is a singleton. Present for API consistency with other getters. */
  status?: string | null;
  /** Override resolved locale (BCP 47 code). */
  locale?: string;
};

export type BuildSiteMetadataOptions = {
  siteUrl?: string;
  path?: string;
  title?: string;
  description?: string | null;
  absoluteTitle?: boolean;
  type?: "website" | "article";
  noIndex?: boolean;
};

export type SiteMetadata = {
  title: string | { absolute: string };
  description?: string;
  icons?: { icon?: string };
  alternates?: { canonical?: string };
  openGraph?: {
    title: string;
    description?: string;
    url?: string;
    siteName?: string;
    type?: "website" | "article";
    images?: Array<{ url: string }>;
  };
  twitter?: {
    card: "summary" | "summary_large_image";
    title: string;
    description?: string;
    images?: string[];
  };
  robots?: { index: boolean; follow: boolean } | undefined;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  site_settings: SiteSettingsRow;
  site_settings_translations: SiteSettingsTranslation[];
};
