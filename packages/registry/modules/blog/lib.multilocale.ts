import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";
import type {
  BlogAuthor,
  BlogAuthorTranslation,
  BlogCategory,
  BlogCategoryTranslation,
  BlogPost,
  BlogPostTranslation,
  GetBlogAuthorsOptions,
  GetBlogBySlugOptions,
  GetBlogCategoriesOptions,
  GetBlogPostsOptions,
} from "./types";

export type {
  BlogAuthor,
  BlogAuthorTranslation,
  BlogCategory,
  BlogCategoryTranslation,
  BlogPost,
  BlogPostTranslation,
  DirectusFileRef,
  GetBlogAuthorsOptions,
  GetBlogBySlugOptions,
  GetBlogCategoriesOptions,
  GetBlogPostsOptions,
  PostsCategoriesRow,
} from "./types";

/* ── locale helpers ── */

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
  } catch {
    /* locale helper unavailable */
  }
  return defaultLocale;
}

/* ── flatten helpers ── */

type JunctionCategory = {
  id?: number | string;
  categories_id?: BlogCategory | string | null;
};

function flattenPost(
  row: Record<string, unknown>,
  locale: string,
): BlogPost {
  const trans = pickTranslation(
    row.translations as BlogPostTranslation[] | undefined,
    locale,
  );
  let author: BlogPost["author"] = row.author as BlogPost["author"];
  if (author && typeof author === "object") {
    author = flattenAuthor(author as unknown as Record<string, unknown>, locale);
  }
  const rawCategories = row.categories;
  let categories: BlogPost["categories"] = null;
  if (Array.isArray(rawCategories)) {
    categories = rawCategories.map((item) => {
      if (!item || typeof item !== "object") return item as string;
      if ("title" in item && "id" in item && !("translations" in item)) {
        return item as BlogCategory;
      }
      const related =
        "categories_id" in item
          ? (item as JunctionCategory).categories_id
          : item;
      if (related && typeof related === "object") {
        return flattenCategory(
          related as unknown as Record<string, unknown>,
          locale,
        );
      }
      return related as string;
    }) as BlogPost["categories"];
  }
  return {
    id: row.id as string,
    status: row.status as BlogPost["status"],
    title: trans?.title ?? "",
    slug: trans?.slug ?? "",
    excerpt: trans?.excerpt ?? null,
    body: trans?.body ?? null,
    published_at: (row.published_at as string | null) ?? null,
    featured_image: row.featured_image as BlogPost["featured_image"],
    author,
    categories,
  };
}

function flattenCategory(
  row: Record<string, unknown>,
  locale: string,
): BlogCategory {
  const trans = pickTranslation(
    row.translations as BlogCategoryTranslation[] | undefined,
    locale,
  );
  return {
    id: row.id as string,
    title: trans?.title ?? "",
    slug: trans?.slug ?? "",
  };
}

function flattenAuthor(
  row: Record<string, unknown>,
  locale: string,
): BlogAuthor {
  const trans = pickTranslation(
    row.translations as BlogAuthorTranslation[] | undefined,
    locale,
  );
  return {
    id: row.id as string,
    status: row.status as BlogAuthor["status"],
    name: row.name as string,
    slug: row.slug as string,
    avatar: row.avatar as BlogAuthor["avatar"],
    bio: trans?.bio ?? null,
  };
}

/* ── field lists ── */

const POST_LIST_FIELDS = [
  "id",
  "status",
  "published_at",
  "featured_image",
  { author: ["id", "name", "slug", "avatar"] },
  {
    translations: ["id", "languages_code", "title", "slug", "excerpt"],
  },
] as const;

const POST_DETAIL_FIELDS = [
  "id",
  "status",
  "published_at",
  "featured_image",
  {
    author: [
      "id",
      "name",
      "slug",
      "avatar",
      { translations: ["id", "languages_code", "bio"] },
    ],
  },
  { categories: ["id", { categories_id: ["id", { translations: ["id", "languages_code", "title", "slug"] }] }] },
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "excerpt",
      "body",
    ],
  },
] as const;

const AUTHOR_FIELDS = [
  "id",
  "status",
  "name",
  "slug",
  "avatar",
  { translations: ["id", "languages_code", "bio"] },
] as const;

const CATEGORY_FIELDS = [
  "id",
  { translations: ["id", "languages_code", "title", "slug"] },
] as const;

/* ── presentational helpers ── */

export function authorName(post: BlogPost): string | null {
  return typeof post.author === "object" && post.author?.name
    ? post.author.name
    : null;
}

export function authorAvatarUrl(post: BlogPost): string | null {
  if (typeof post.author !== "object" || !post.author) return null;
  const id = directusFileId(post.author.avatar);
  return id ? directusAssetUrl(id) : null;
}

export function featuredImageUrl(post: BlogPost): string | null {
  const id = directusFileId(post.featured_image);
  return id ? directusAssetUrl(id) : null;
}

export function normalizeCategories(
  raw: BlogPost["categories"] | JunctionCategory[] | null | undefined,
): BlogCategory[] {
  if (!Array.isArray(raw)) return [];
  const out: BlogCategory[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    if ("title" in item && "id" in item) {
      out.push(item as BlogCategory);
      continue;
    }
    const related = (item as JunctionCategory).categories_id;
    if (related && typeof related === "object" && "id" in related) {
      out.push(related);
    }
  }
  return out;
}

/* ── query helpers ── */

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

/** Posts, newest first. Defaults to status=published. */
export async function getBlogPosts(
  options: GetBlogPostsOptions = {},
): Promise<BlogPost[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.posts) {
    dkitQueryFailed(
      'collections.posts missing from lib/dkit/config — re-run `dkit add blog` (check collection prefix matches Directus, e.g. "dkit_posts")',
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [];
  if (status) and.push(status);
  if (options.category) {
    and.push({
      categories: {
        categories_id: {
          translations: {
            _and: [
              { languages_code: { _eq: locale } },
              { slug: { _eq: options.category } },
            ],
          },
        },
      },
    });
  }
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.posts, {
        filter: and.length ? { _and: and } : undefined,
        deep: { translations: { _filter: translationsFilter(locale) } } as Record<string, unknown>,
        fields: [...POST_LIST_FIELDS],
        sort: options.sort ?? ["-published_at"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as Record<string, unknown>[]).map((r) =>
      flattenPost(r, locale),
    );
  } catch (err) {
    dkitQueryFailed(
      `getBlogPosts failed (collection=${collections.posts})`,
      err,
    );
    return [];
  }
}

export async function getBlogPostBySlug(
  slug: string,
  options: GetBlogBySlugOptions = {},
): Promise<BlogPost | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.posts) {
    dkitQueryFailed("collections.posts missing from lib/dkit/config");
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
      readItems(collections.posts, {
        filter: { _and: and },
        fields: [...POST_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as Record<string, unknown>[])[0];
    return row ? flattenPost(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(
      `getBlogPostBySlug(${slug}) failed (collection=${collections.posts})`,
      err,
    );
    return null;
  }
}

export async function getBlogPostById(
  id: string,
  options: GetBlogBySlugOptions = {},
): Promise<BlogPost | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.posts) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.posts, id, {
        fields: [...POST_DETAIL_FIELDS],
      }),
    );
    return row ? flattenPost(row as Record<string, unknown>, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getBlogPostById(${id}) failed`, err);
    return null;
  }
}

/** Authors, by name. */
export async function getBlogAuthors(
  options: GetBlogAuthorsOptions = {},
): Promise<BlogAuthor[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.authors) return [];
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.authors, {
        filter: status,
        deep: { translations: { _filter: translationsFilter(locale) } } as Record<string, unknown>,
        fields: [...AUTHOR_FIELDS],
        sort: options.sort ?? ["name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as Record<string, unknown>[]).map((r) =>
      flattenAuthor(r, locale),
    );
  } catch (err) {
    dkitQueryFailed(
      `getBlogAuthors failed (collection=${collections.authors})`,
      err,
    );
    return [];
  }
}

export async function getBlogAuthorBySlug(
  slug: string,
  options: GetBlogBySlugOptions = {},
): Promise<BlogAuthor | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.authors) return null;
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [{ slug: { _eq: slug } }];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(
      readItems(collections.authors, {
        filter: { _and: and },
        fields: [...AUTHOR_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as Record<string, unknown>[])[0];
    return row ? flattenAuthor(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getBlogAuthorBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getBlogAuthorById(
  id: string,
  options: GetBlogBySlugOptions = {},
): Promise<BlogAuthor | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.authors) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.authors, id, {
        fields: [...AUTHOR_FIELDS],
      }),
    );
    return row ? flattenAuthor(row as Record<string, unknown>, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getBlogAuthorById(${id}) failed`, err);
    return null;
  }
}

/** Categories, by title. */
export async function getBlogCategories(
  options: GetBlogCategoriesOptions = {},
): Promise<BlogCategory[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.categories) return [];
  const locale = await resolveLocale(options.locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.categories, {
        deep: { translations: { _filter: translationsFilter(locale) } } as Record<string, unknown>,
        fields: [...CATEGORY_FIELDS],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as Record<string, unknown>[]).map((r) =>
      flattenCategory(r, locale),
    );
  } catch (err) {
    dkitQueryFailed(
      `getBlogCategories failed (collection=${collections.categories})`,
      err,
    );
    return [];
  }
}

export async function getBlogCategoryBySlug(
  slug: string,
  options: { locale?: string } = {},
): Promise<BlogCategory | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.categories) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.categories, {
        filter: {
          translations: {
            _and: [
              { languages_code: { _eq: locale } },
              { slug: { _eq: slug } },
            ],
          },
        },
        fields: [...CATEGORY_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as Record<string, unknown>[])[0];
    return row ? flattenCategory(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getBlogCategoryBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getBlogCategoryById(
  id: string,
  options: { locale?: string } = {},
): Promise<BlogCategory | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.categories) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.categories, id, {
        fields: [...CATEGORY_FIELDS],
      }),
    );
    return row ? flattenCategory(row as Record<string, unknown>, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getBlogCategoryById(${id}) failed`, err);
    return null;
  }
}

/** @deprecated prefer getBlogPosts({ category }) */
export async function getBlogPostsByCategorySlug(
  categorySlug: string,
  options: Omit<GetBlogPostsOptions, "category"> = {},
): Promise<BlogPost[]> {
  return getBlogPosts({ ...options, category: categorySlug });
}

/** @deprecated prefer getBlogPostBySlug */
export const getBlogPost = getBlogPostBySlug;
/** @deprecated prefer getBlogPosts */
export const getPosts = getBlogPosts;
/** @deprecated prefer getBlogPostBySlug */
export const getPostBySlug = getBlogPostBySlug;
/** @deprecated prefer getBlogPostById */
export const getPostById = getBlogPostById;
/** @deprecated prefer getBlogPostBySlug */
export const getPost = getBlogPostBySlug;
/** @deprecated prefer getBlogCategories */
export const getCategories = getBlogCategories;
/** @deprecated prefer getBlogAuthors */
export const getAuthors = getBlogAuthors;
/** @deprecated prefer getBlogAuthorBySlug */
export const getAuthorBySlug = getBlogAuthorBySlug;
/** @deprecated prefer getBlogAuthorById */
export const getAuthorById = getBlogAuthorById;
