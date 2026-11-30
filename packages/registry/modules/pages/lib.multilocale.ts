import {
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";
import type {
  GetPageBySlugOptions,
  GetPagesOptions,
  SitePage,
  SitePageTranslation,
} from "./types";

export type {
  GetPageBySlugOptions,
  GetPagesOptions,
  SitePage,
  SitePageTranslation,
} from "./types";

function pickTranslation<
  T extends { languages_code?: string | { code?: string } },
>(rows: T[] | null | undefined, locale: string): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return (
    rows.find((r) => {
      const code =
        typeof r.languages_code === "string"
          ? r.languages_code
          : r.languages_code?.code;
      return code === locale;
    }) ?? rows[0]
  );
}

async function resolveLocale(explicit?: string | null): Promise<string> {
  if (explicit) return explicit;
  try {
    const req = await getRequestLocale();
    if (req) return req;
  } catch {}
  return defaultLocale;
}

function flattenPage(row: Record<string, unknown>, locale: string): SitePage {
  const trans = pickTranslation(
    row.translations as SitePageTranslation[] | undefined,
    locale,
  );
  return {
    id: row.id as string,
    status: row.status as SitePage["status"],
    title: trans?.title ?? "",
    slug: trans?.slug ?? "",
    excerpt: trans?.excerpt ?? null,
    body: trans?.body ?? null,
    published_at: (row.published_at as string | null) ?? null,
  };
}

const PAGE_LIST_FIELDS = [
  "id",
  "status",
  "published_at",
  { translations: ["id", "languages_code", "title", "slug", "excerpt"] },
] as const;

const PAGE_DETAIL_FIELDS = [
  "id",
  "status",
  "published_at",
  { translations: ["id", "languages_code", "title", "slug", "excerpt", "body"] },
] as const;

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

function translationsFilter(locale: string) {
  return { languages_code: { _eq: locale } };
}

export async function getPages(
  options: GetPagesOptions = {},
): Promise<SitePage[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.pages) {
    dkitQueryFailed(
      'collections.pages missing from lib/dkit/config — re-run `dkit add pages`',
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.pages, {
        filter: statusFilter(options.status),
        deep: { translations: { _filter: translationsFilter(locale) } } as Record<string, unknown>,
        fields: [...PAGE_LIST_FIELDS],
        sort: options.sort ?? ["-published_at"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as Record<string, unknown>[]).map((r) => flattenPage(r, locale));
  } catch (err) {
    dkitQueryFailed(`getPages failed (collection=${collections.pages})`, err);
    return [];
  }
}

export async function getPageBySlug(
  slug: string,
  options: GetPageBySlugOptions = {},
): Promise<SitePage | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.pages) {
    dkitQueryFailed("collections.pages missing from lib/dkit/config");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [
    {
      translations: {
        _and: [
          { languages_code: { _eq: locale } },
          { slug: { _eq: slug } },
        ],
      },
    },
  ];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(
      readItems(collections.pages, {
        filter: { _and: and },
        fields: [...PAGE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as Record<string, unknown>[])[0];
    return row ? flattenPage(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getPageBySlug(${slug}) failed (collection=${collections.pages})`, err);
    return null;
  }
}

export async function getPageById(
  id: string,
  options: GetPageBySlugOptions = {},
): Promise<SitePage | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.pages) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.pages, id, {
        fields: [...PAGE_DETAIL_FIELDS],
      }),
    );
    return row ? flattenPage(row as Record<string, unknown>, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getPageById(${id}) failed`, err);
    return null;
  }
}

/** @deprecated prefer getPageBySlug */
export const getPage = getPageBySlug;
