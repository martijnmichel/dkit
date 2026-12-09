type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

export type BlogAuthor = {
  id: string;
  status: "published" | "draft";
  name: string;
  slug: string;
  avatar?: string | DirectusFileRef | null;
  bio?: string | null;
};

export type BlogCategory = {
  id: string;
  title: string;
  slug: string;
};

/** M2M junction (Directus `posts_categories`). */
export type PostsCategoriesRow = {
  id: number;
  posts_id: string | BlogPostRow;
  categories_id: string | BlogCategory;
};

/**
 * Wire / schema shape for `posts` — categories are junction rows when expanded.
 * Services map this to public `BlogPost`.
 */
export type BlogPostRow = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string | null;
  published_at?: string | null;
  featured_image?: string | DirectusFileRef | null;
  author?: string | BlogAuthor | null;
  categories?: PostsCategoriesRow[] | null;
};

/** Public post — categories already flattened for UI. */
export type BlogPost = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string | null;
  published_at?: string | null;
  featured_image?: string | DirectusFileRef | null;
  author?: string | BlogAuthor | null;
  categories?: BlogCategory[] | null;
};

/** Shared list/query options for blog fetches. */
export type GetBlogPostsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: BlogPost["status"] | null;
  limit?: number;
  /** Filter by category slug. */
  category?: string;
  sort?: Array<SortField<"published_at" | "id" | "status">>;
};

/** Paginated list options for `getBlogPostsPage`. */
export type GetBlogPostsPageOptions = GetBlogPostsOptions & {
  /** 1-based page index. Default `1`. */
  page?: number;
};

export type GetBlogAuthorsOptions = {
  status?: BlogAuthor["status"] | null;
  limit?: number;
  sort?: Array<SortField<"name" | "id" | "status" | "slug">>;
};

export type GetBlogCategoriesOptions = {
  limit?: number;
  sort?: Array<SortField<"id">>;
};

export type GetBlogBySlugOptions = {
  status?: BlogPost["status"] | null;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  posts: BlogPostRow[];
  authors: BlogAuthor[];
  categories: BlogCategory[];
  posts_categories: PostsCategoriesRow[];
};
