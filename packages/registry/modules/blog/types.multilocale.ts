export type DirectusFileRef = {
  id: string;
};

/* ── Translation row types (for SDK schema / COLLECTION_TYPES) ── */

export type BlogPostTranslation = {
  id: number;
  posts_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string | null;
};

export type BlogCategoryTranslation = {
  id: number;
  categories_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
};

export type BlogAuthorTranslation = {
  id: number;
  authors_id?: string;
  languages_code?: string | { code?: string };
  bio?: string | null;
};

/* ── Public API types (flat — UI sees the same shape) ── */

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
  categories?: Array<string | BlogCategory> | null;
};

export type PostsCategoriesRow = {
  id: number;
  posts_id: string | BlogPost;
  categories_id: string | BlogCategory;
};

/** Shared list/query options for blog fetches. */
export type GetBlogPostsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: string | null;
  limit?: number;
  /** Filter by category slug. */
  category?: string;
  sort?: string[];
  /** Override resolved locale (BCP 47 code). */
  locale?: string;
};

export type GetBlogAuthorsOptions = {
  status?: string | null;
  limit?: number;
  sort?: string[];
  locale?: string;
};

export type GetBlogCategoriesOptions = {
  limit?: number;
  sort?: string[];
  locale?: string;
};

export type GetBlogBySlugOptions = {
  status?: string | null;
  locale?: string;
};
