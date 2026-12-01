import {
  aggregate,
  directusAssetUrl,
  directusFileId,
  queryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import {
  aggregateCount,
  DEFAULT_PAGE_SIZE,
  queryLimit,
  statusFilter,
  toPaginated,
  type Paginated,
} from "@/lib/dkit/helpers";
import {
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  BlogAuthor,
  BlogAuthorRow,
  BlogCategory,
  BlogCategoryRow,
  BlogPost,
  BlogPostRow,
  GetBlogAuthorsOptions,
  GetBlogBySlugOptions,
  GetBlogCategoriesOptions,
  GetBlogPostsOptions,
  GetBlogPostsPageOptions,
} from "./types.multilocale";

export type {
  BlogAuthor,
  BlogAuthorRow,
  BlogAuthorTranslation,
  BlogCategory,
  BlogCategoryRow,
  BlogCategoryTranslation,
  BlogPost,
  BlogPostRow,
  BlogPostTranslation,
  DirectusFileRef,
  GetBlogAuthorsOptions,
  GetBlogBySlugOptions,
  GetBlogCategoriesOptions,
  GetBlogPostsOptions,
  GetBlogPostsPageOptions,
  PostsCategoriesRow,
} from "./types.multilocale";
export type { Paginated } from "@/lib/dkit/helpers";

/* ── locale → public shape ── */

function flattenCategory(row: BlogCategoryRow, locale: string): BlogCategory | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      title: t.title,
      slug: t.slug,
    }),
    { required: ["title", "slug"] },
  );
}

function flattenAuthor(row: BlogAuthorRow, locale: string): BlogAuthor {
  return (
    withLocale(row, locale, (r, t) => ({
      id: r.id,
      status: r.status,
      name: r.name,
      slug: r.slug,
      avatar: r.avatar,
      bio: t?.bio ?? null,
    })) ?? {
      id: row.id,
      status: row.status,
      name: row.name,
      slug: row.slug,
      avatar: row.avatar,
      bio: null,
    }
  );
}

function flattenPost(row: BlogPostRow, locale: string): BlogPost | null {
  return withLocale(
    row,
    locale,
    (r, t) => {
      let author: BlogPost["author"] = null;
      if (typeof r.author === "string") {
        author = r.author;
      } else if (r.author && typeof r.author === "object") {
        author = flattenAuthor(r.author, locale);
      }

      let categories: BlogPost["categories"] = null;
      if (Array.isArray(r.categories)) {
        const out: BlogCategory[] = [];
        for (const item of r.categories) {
          if (!item || typeof item !== "object") continue;
          const related = item.categories_id;
          if (related && typeof related === "object") {
            const flat = flattenCategory(related, locale);
            if (flat) out.push(flat);
          }
        }
        categories = out;
      }

      return {
        id: r.id,
        status: r.status,
        title: t.title,
        slug: t.slug,
        excerpt: t.excerpt ?? null,
        body: t.body ?? null,
        published_at: r.published_at ?? null,
        featured_image: r.featured_image,
        author,
        categories,
      };
    },
    { required: ["title", "slug"] },
  );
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
  {
    categories: [
      "id",
      {
        categories_id: [
          "id",
          { translations: ["id", "languages_code", "title", "slug"] },
        ],
      },
    ],
  },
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

/** Posts, newest first. Defaults to status=published. */
export async function getBlogPosts(
  options: GetBlogPostsOptions = {},
): Promise<BlogPost[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.posts) {
    queryFailed(
      'collections.posts missing from lib/dkit/config — re-run `dkit add blog` (check collection prefix matches Directus, e.g. "dkit_posts")',
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and = [requireLocaleTranslation(locale)];
  if (status) and.unshift(status);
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
  const filter = { _and: and };
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.posts, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...POST_LIST_FIELDS],
        sort: options.sort ?? ["-published_at"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as BlogPostRow[])
      .map((r) => flattenPost(r, locale))
      .filter((p): p is BlogPost => p != null);
  } catch (err) {
    queryFailed(
      `getBlogPosts failed (collection=${collections.posts})`,
      err,
    );
    return [];
  }
}

/** Paginated posts for infinite / load-more UIs. */
export async function getBlogPostsPage(
  options: GetBlogPostsPageOptions = {},
): Promise<Paginated<BlogPost>> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? DEFAULT_PAGE_SIZE);
  const empty = toPaginated<BlogPost>([], page, limit, 0);
  const client = getDirectus();
  if (!client) return empty;
  if (!collections.posts) {
    queryFailed(
      'collections.posts missing from lib/dkit/config — re-run `dkit add blog`',
    );
    return empty;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and = [requireLocaleTranslation(locale)];
  if (status) and.unshift(status);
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
  const filter = { _and: and };
  const sort = options.sort ?? ["-published_at"];
  try {
    const [rows, countRows] = await Promise.all([
      client.request(
        readItems(collections.posts, {
          filter,
          deep: translationsDeepFilter(locale),
          fields: [...POST_LIST_FIELDS],
          sort,
          limit,
          page,
        }),
      ),
      client.request(
        aggregate(collections.posts, {
          aggregate: { count: "*" },
          query: { filter },
        }),
      ),
    ]);
    const data = (rows as BlogPostRow[])
      .map((r) => flattenPost(r, locale))
      .filter((p): p is BlogPost => p != null);
    return toPaginated(data, page, limit, aggregateCount(countRows));
  } catch (err) {
    queryFailed(`getBlogPostsPage failed (collection=${collections.posts})`, err);
    return empty;
  }
}

export async function getBlogPostBySlug(
  slug: string,
  options: GetBlogBySlugOptions = {},
): Promise<BlogPost | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.posts) {
    queryFailed("collections.posts missing from lib/dkit/config");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const bySlug = {
    translations: {
      _and: [
        { languages_code: { _eq: locale } },
        { slug: { _eq: slug } },
        { title: { _nempty: true } },
      ],
    },
  };
  const filter = status ? { _and: [status, bySlug] } : bySlug;
try {
    const rows = await client.request(
      readItems(collections.posts, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...POST_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as BlogPostRow[])[0];
    return row ? flattenPost(row, locale) : null;
  } catch (err) {
    queryFailed(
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
    const rows = await client.request(
      readItems(collections.posts, {
        filter: { _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)] },
        deep: translationsDeepFilter(locale),
        fields: [...POST_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as BlogPostRow[])[0];
    return row ? flattenPost(row, locale) : null;
  } catch (err) {
    queryFailed(`getBlogPostById(${id}) failed`, err);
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
        deep: translationsDeepFilter(locale),
        fields: [...AUTHOR_FIELDS],
        sort: options.sort ?? ["name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as BlogAuthorRow[]).map((r) => flattenAuthor(r, locale));
  } catch (err) {
    queryFailed(
      `getBlogAuthors failed (collection=${collections.authors})`,
      err,
    );
    return [];
  }
}

export async function getBlogAuthorBySlug(
  slug: string,
  options: Pick<GetBlogAuthorsOptions, "status" | "locale"> = {},
): Promise<BlogAuthor | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.authors) return null;
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.authors, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...AUTHOR_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as BlogAuthorRow[])[0];
    return row ? flattenAuthor(row, locale) : null;
  } catch (err) {
    queryFailed(`getBlogAuthorBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getBlogAuthorById(
  id: string,
  options: Pick<GetBlogAuthorsOptions, "locale"> = {},
): Promise<BlogAuthor | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.authors) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.authors, id, {
        deep: translationsDeepFilter(locale),
        fields: [...AUTHOR_FIELDS],
      }),
    );
    return row ? flattenAuthor(row as BlogAuthorRow, locale) : null;
  } catch (err) {
    queryFailed(`getBlogAuthorById(${id}) failed`, err);
    return null;
  }
}

/** Categories that have a title+slug for the active locale. */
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
        filter: requireLocaleTranslation(locale),
        deep: translationsDeepFilter(locale),
        fields: [...CATEGORY_FIELDS],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as BlogCategoryRow[])
      .map((r) => flattenCategory(r, locale))
      .filter((c): c is BlogCategory => c != null);
  } catch (err) {
    queryFailed(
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
              { title: { _nempty: true } },
            ],
          },
        },
        deep: translationsDeepFilter(locale),
        fields: [...CATEGORY_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as BlogCategoryRow[])[0];
    return row ? flattenCategory(row, locale) : null;
  } catch (err) {
    queryFailed(`getBlogCategoryBySlug(${slug}) failed`, err);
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
    const rows = await client.request(
      readItems(collections.categories, {
        filter: { _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)] },
        deep: translationsDeepFilter(locale),
        fields: [...CATEGORY_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as BlogCategoryRow[])[0];
    return row ? flattenCategory(row, locale) : null;
  } catch (err) {
    queryFailed(`getBlogCategoryById(${id}) failed`, err);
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
