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
import type {
  BlogAuthor,
  BlogCategory,
  BlogPost,
  BlogPostRow,
  GetBlogAuthorsOptions,
  GetBlogBySlugOptions,
  GetBlogCategoriesOptions,
  GetBlogPostsOptions,
  GetBlogPostsPageOptions,
  PostsCategoriesRow,
} from "./types";

export type {
  BlogAuthor,
  BlogCategory,
  BlogPost,
  BlogPostRow,
  DirectusFileRef,
  GetBlogAuthorsOptions,
  GetBlogBySlugOptions,
  GetBlogCategoriesOptions,
  GetBlogPostsOptions,
  GetBlogPostsPageOptions,
  PostsCategoriesRow,
} from "./types";
export type { Paginated } from "@/lib/dkit/helpers";

const POST_LIST_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "excerpt",
  "published_at",
  "featured_image",
  { author: ["id", "name", "slug", "avatar"] },
] as const;

const POST_DETAIL_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "body",
  "excerpt",
  "published_at",
  "featured_image",
  { author: ["id", "name", "slug", "avatar", "bio"] },
  { categories: ["id", { categories_id: ["id", "title", "slug"] }] },
] as const;

const AUTHOR_FIELDS = ["id", "status", "name", "slug", "avatar", "bio"] as const;
const CATEGORY_FIELDS = ["id", "title", "slug"] as const;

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

/** Unwrap M2M junction rows → public categories. */
function mapPost(row: BlogPostRow): BlogPost {
  const categories: BlogCategory[] = [];
  if (Array.isArray(row.categories)) {
    for (const item of row.categories) {
      if (!item || typeof item !== "object") continue;
      const related = item.categories_id;
      if (related && typeof related === "object" && "id" in related) {
        categories.push(related);
      }
    }
  }
  return {
    id: row.id,
    status: row.status,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt ?? null,
    body: row.body ?? null,
    published_at: row.published_at ?? null,
    featured_image: row.featured_image,
    author: row.author ?? null,
    categories,
  };
}

/** Posts, newest first. Defaults to status=published (pass status: null to skip). */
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
  const status = statusFilter(options.status);
  const category = options.category
    ? {
        categories: {
          categories_id: { slug: { _eq: options.category } },
        },
      }
    : undefined;
  const filter =
    status && category
      ? { _and: [status, category] }
      : (status ?? category);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.posts, {
        filter,
        fields: [...POST_LIST_FIELDS],
        sort: options.sort ?? ["-published_at"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as BlogPostRow[]).map(mapPost);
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
  const status = statusFilter(options.status);
  const category = options.category
    ? {
        categories: {
          categories_id: { slug: { _eq: options.category } },
        },
      }
    : undefined;
  const filter =
    status && category
      ? { _and: [status, category] }
      : (status ?? category);
  const sort = options.sort ?? ["-published_at"];
  try {
    const [rows, countRows] = await Promise.all([
      client.request(
        readItems(collections.posts, {
          filter,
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
    return toPaginated(
      (rows as BlogPostRow[]).map(mapPost),
      page,
      limit,
      aggregateCount(countRows),
    );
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
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.posts, {
        filter,
        fields: [...POST_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as BlogPostRow[])[0];
    return row ? mapPost(row) : null;
  } catch (err) {
    queryFailed(
      `getBlogPostBySlug(${slug}) failed (collection=${collections.posts})`,
      err,
    );
    return null;
  }
}

export async function getBlogPostById(id: string): Promise<BlogPost | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.posts) return null;
  try {
    const row = await client.request(
      readItem(collections.posts, id, {
        fields: [...POST_DETAIL_FIELDS],
      }),
    );
    return row ? mapPost(row as BlogPostRow) : null;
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
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.authors, {
        filter: status,
        fields: [...AUTHOR_FIELDS],
        sort: options.sort ?? ["name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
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
  options: Pick<GetBlogAuthorsOptions, "status"> = {},
): Promise<BlogAuthor | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.authors) return null;
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.authors, {
        filter,
        fields: [...AUTHOR_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    queryFailed(`getBlogAuthorBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getBlogAuthorById(id: string): Promise<BlogAuthor | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.authors) return null;
  try {
    return await client.request(
      readItem(collections.authors, id, {
        fields: [...AUTHOR_FIELDS],
      }),
    );
  } catch (err) {
    queryFailed(`getBlogAuthorById(${id}) failed`, err);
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
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.categories, {
        fields: [...CATEGORY_FIELDS],
        sort: options.sort ?? ["title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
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
): Promise<BlogCategory | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.categories) return null;
  try {
    const rows = await client.request(
      readItems(collections.categories, {
        filter: { slug: { _eq: slug } },
        fields: [...CATEGORY_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    queryFailed(`getBlogCategoryBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getBlogCategoryById(
  id: string,
): Promise<BlogCategory | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.categories) return null;
  try {
    return await client.request(
      readItem(collections.categories, id, {
        fields: [...CATEGORY_FIELDS],
      }),
    );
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
