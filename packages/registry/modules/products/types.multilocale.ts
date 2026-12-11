type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

export type ProductGalleryItem = {
  id?: number;
  directus_files_id?: string | DirectusFileRef | null;
  sort?: number | null;
};

export type ProductCategoryTranslation = {
  id: number;
  product_categories_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
};

export type ProductCategoryRow = {
  id: string;
  status: "published" | "draft" | "archived";
  image?: string | DirectusFileRef | null;
  sort?: number | null;
  translations?: ProductCategoryTranslation[] | null;
};

export type ProductCategory = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  image?: string | DirectusFileRef | null;
  sort?: number | null;
};

export type ProductVariantTranslation = {
  id: number;
  product_variants_id?: string;
  languages_code?: string | { code?: string };
  label: string;
  price_label?: string | null;
};

/** Editorial availability — not a live inventory counter. */
export type ProductAvailability =
  | "in_stock"
  | "low_stock"
  | "out_of_stock"
  | "preorder"
  | "discontinued";

export type ProductVariantRow = {
  id: string;
  price?: number | null;
  sku?: string | null;
  sort?: number | null;
  featured_image?: string | DirectusFileRef | null;
  availability?: ProductAvailability | null;
  translations?: ProductVariantTranslation[] | null;
};

export type ProductVariant = {
  id: string;
  label: string;
  price?: number | null;
  price_label?: string | null;
  sku?: string | null;
  sort?: number | null;
  featured_image?: string | DirectusFileRef | null;
  /** When null/undefined, inherit the product availability. */
  availability?: ProductAvailability | null;
};

export type ProductTranslation = {
  id: number;
  products_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  summary?: string | null;
  body?: string | null;
  price_label?: string | null;
};

export type ProductRow = {
  id: string;
  status: "published" | "draft" | "archived";
  featured_image?: string | DirectusFileRef | null;
  gallery?: ProductGalleryItem[] | null;
  category?: string | ProductCategoryRow | null;
  price?: number | null;
  featured?: boolean | null;
  external_url?: string | null;
  /** `null`/omitted = not a stocked product (don't show availability). */
  availability?: ProductAvailability | null;
  sort?: number | null;
  variants?: ProductVariantRow[] | null;
  translations?: ProductTranslation[] | null;
};

export type Product = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  summary?: string | null;
  body?: string | null;
  featured_image?: string | DirectusFileRef | null;
  gallery?: ProductGalleryItem[] | null;
  category?: string | ProductCategory | null;
  price?: number | null;
  price_label?: string | null;
  featured?: boolean | null;
  external_url?: string | null;
  /** `null`/omitted = not a stocked product (don't show availability). */
  availability?: ProductAvailability | null;
  sort?: number | null;
  variants?: ProductVariant[] | null;
};

export type GetProductsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: Product["status"] | null;
  limit?: number;
  category?: string;
  search?: string;
  sort?: "manual" | "title" | "price_asc" | "price_desc" | "newest";
  featured?: boolean;
  locale?: string;
};

export type GetProductsPageOptions = GetProductsOptions & {
  /** 1-based page index. Default `1`. */
  page?: number;
};

export type GetProductBySlugOptions = {
  status?: Product["status"] | null;
  locale?: string;
};

export type GetProductCategoriesOptions = {
  status?: ProductCategory["status"] | null;
  limit?: number;
  locale?: string;
};

export type GetProductsByCategoryOptions = {
  status?: Product["status"] | null;
  limit?: number;
  sort?: "manual" | "title" | "price_asc" | "price_desc" | "newest";
  locale?: string;
};

/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  products: ProductRow[];
  products_translations: ProductTranslation[];
  product_categories: ProductCategoryRow[];
  product_categories_translations: ProductCategoryTranslation[];
  product_variants: ProductVariantRow[];
  product_variants_translations: ProductVariantTranslation[];
};
