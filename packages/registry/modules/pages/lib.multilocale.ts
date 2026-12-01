import {
  dkitQueryFailed,
  getDirectus,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import {
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  GetPageBySlugOptions,
  GetPagesOptions,
  SitePage,
  SitePageRow,
} from "./types.multilocale";

export type {
  GetPageBySlugOptions,
  GetPagesOptions,
  SitePage,
  SitePageRow,
  SitePageTranslation,
} from "./types.multilocale";

function flattenPage(row: SitePageRow, locale: string): SitePage | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      status: r.status,
      title: t.title,
      slug: t.slug,
      excerpt: t.excerpt ?? null,
      body: t.body ?? null,
      published_at: r.published_at ?? null,
    }),
    { required: ["title", "slug"] },
  );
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
  const status = statusFilter(options.status);
  const and: object[] = [requireLocaleTranslation(locale)];
  if (status) and.unshift(status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.pages, {
        filter: { _and: and },
        deep: translationsDeepFilter(locale),
        fields: [...PAGE_LIST_FIELDS],
        sort: options.sort ?? ["-published_at"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as SitePageRow[])
      .map((r) => flattenPage(r, locale))
      .filter((p): p is SitePage => p != null);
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
  const and: object[] = [
    {
      translations: {
        _and: [
          { languages_code: { _eq: locale } },
          { slug: { _eq: slug } },
          { title: { _nempty: true } },
        ],
      },
    },
  ];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(
      readItems(collections.pages, {
        filter: { _and: and },
        deep: translationsDeepFilter(locale),
        fields: [...PAGE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as SitePageRow[])[0];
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
    const rows = await client.request(
      readItems(collections.pages, {
        filter: {
          _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)],
        },
        deep: translationsDeepFilter(locale),
        fields: [...PAGE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as SitePageRow[])[0];
    return row ? flattenPage(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getPageById(${id}) failed`, err);
    return null;
  }
}

/** @deprecated prefer getPageBySlug */
export const getPage = getPageBySlug;
