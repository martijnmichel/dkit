type DkitSortField<T extends string> = T | `-${T}`;

/* ── Translation row type ── */

export type SitePageTranslation = {
  id: number;
  pages_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string | null;
};

/* ── Wire type (Directus / DkitSchema when multilocales) ── */

export type SitePageRow = {
  id: string;
  status: "published" | "draft" | "archived";
  published_at?: string | null;
  translations?: SitePageTranslation[] | null;
};

/* ── Public API type (flat) ── */

export type SitePage = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string | null;
  published_at?: string | null;
};

/** Shared list/query options for pages fetches. */
export type GetPagesOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: SitePage["status"] | null;
  limit?: number;
  sort?: Array<DkitSortField<"published_at" | "id" | "status">>;
  locale?: string;
};

export type GetPageBySlugOptions = {
  status?: SitePage["status"] | null;
  locale?: string;
};
