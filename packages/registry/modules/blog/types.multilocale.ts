type DkitSortField<T extends string> = T | `-${T}`;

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

/* ── Wire types (Directus response / DkitSchema when multilocale) ── */

export type BlogAuthorRow = {
  id: string;
  status: "published" | "draft";
  name: string;
  slug: string;
  avatar?: string | DirectusFileRef | null;
  translations?: BlogAuthorTranslation[] | null;
};

export type BlogCategoryRow = {
  id: string;
  translations?: BlogCategoryTranslation[] | null;
};

export type PostsCategoriesRow = {
  id: number;
  posts_id: string | BlogPostRow;
  categories_id: string | BlogCategoryRow;
};

export type BlogPostRow = {
  id: string;
  status: "published" | "draft" | "archived";
  published_at?: string | null;
  featured_image?: string | DirectusFileRef | null;
  author?: string | BlogAuthorRow | null;
  /** M2M junction rows (expanded `categories_id` is a category wire row). */
  categories?: PostsCategoriesRow[] | null;
  translations?: BlogPostTranslation[] | null;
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

/** Shared list/query options for blog fetches. */
export type GetBlogPostsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: BlogPost["status"] | null;
  limit?: number;
  /** Filter by category slug. */
  category?: string;
  sort?: Array<DkitSortField<"published_at" | "id" | "status">>;
  /** Override resolved locale (BCP 47 code). */
  locale?: string;
};

export type GetBlogAuthorsOptions = {
  status?: BlogAuthor["status"] | null;
  limit?: number;
  sort?: Array<DkitSortField<"name" | "id" | "status" | "slug">>;
  locale?: string;
};

export type GetBlogCategoriesOptions = {
  limit?: number;
  sort?: Array<DkitSortField<"id">>;
  locale?: string;
};

export type GetBlogBySlugOptions = {
  status?: BlogPost["status"] | null;
  locale?: string;
};
