type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

export type ProductGalleryItem = {
  id?: number;
  directus_files_id?: string | DirectusFileRef | null;
  sort?: number | null;
};

export type ProductCategory = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  image?: string | DirectusFileRef | null;
  sort?: number | null;
};

/** Editorial availability — not a live inventory counter. */
export type ProductAvailability =
  | "in_stock"
  | "low_stock"
  | "out_of_stock"
  | "preorder"
  | "discontinued";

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
  date_created?: string | null;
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
};

export type GetProductsPageOptions = GetProductsOptions & {
  /** 1-based page index. Default `1`. */
  page?: number;
};

export type GetProductBySlugOptions = {
  status?: Product["status"] | null;
};

export type GetProductCategoriesOptions = {
  status?: ProductCategory["status"] | null;
  limit?: number;
};

export type GetProductsByCategoryOptions = {
  status?: Product["status"] | null;
  limit?: number;
  sort?: "manual" | "title" | "price_asc" | "price_desc" | "newest";
};

/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  products: Product[];
  product_categories: ProductCategory[];
  product_variants: ProductVariant[];
};
