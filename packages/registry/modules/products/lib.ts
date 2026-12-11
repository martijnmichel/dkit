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
  DirectusFileRef,
  GetProductBySlugOptions,
  GetProductCategoriesOptions,
  GetProductsByCategoryOptions,
  GetProductsOptions,
  GetProductsPageOptions,
  Product,
  ProductCategory,
  ProductAvailability,
  ProductGalleryItem,
  ProductVariant,
} from "./types";

export type {
  DirectusFileRef,
  GetProductBySlugOptions,
  GetProductCategoriesOptions,
  GetProductsByCategoryOptions,
  GetProductsOptions,
  GetProductsPageOptions,
  Product,
  ProductAvailability,
  ProductCategory,
  ProductGalleryItem,
  ProductVariant,
} from "./types";
export type { Paginated } from "@/lib/dkit/helpers";

const VARIANT_FIELDS = [
  "id",
  "label",
  "price",
  "price_label",
  "sku",
  "sort",
  "featured_image",
  "availability",
] as const;

const CATEGORY_FIELDS = ["id", "title", "slug", "status", "image", "sort"] as const;

const PRODUCT_LIST_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "summary",
  "featured_image",
  "price",
  "price_label",
  "featured",
  "external_url",
  "availability",
  "sort",
  "date_created",
  { category: [...CATEGORY_FIELDS] },
  { variants: [...VARIANT_FIELDS] },
] as const;

const PRODUCT_DETAIL_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "summary",
  "body",
  "featured_image",
  "price",
  "price_label",
  "featured",
  "external_url",
  "availability",
  "sort",
  "date_created",
  { category: [...CATEGORY_FIELDS] },
  { variants: [...VARIANT_FIELDS] },
  // Nested so Directus returns file UUIDs, not junction row ids
  { gallery: ["id", "directus_files_id", "sort"] },
] as const;

const PRODUCT_DEEP = {
  variants: { _sort: ["sort" as const] },
  gallery: { _sort: ["sort" as const] },
};

function productSort(
  sort?: GetProductsOptions["sort"],
): Array<"sort" | "title" | "price" | "-price" | "-date_created"> {
  switch (sort) {
    case "title":
      return ["title"];
    case "price_asc":
      return ["price"];
    case "price_desc":
      return ["-price"];
    case "newest":
      return ["-date_created"];
    case "manual":
    default:
      return ["sort", "title"];
  }
}

function buildProductFilter(options: GetProductsOptions): Record<string, unknown> | undefined {
  const parts: Record<string, unknown>[] = [];
  const status = statusFilter(options.status);
  if (status) parts.push(status);
  if (options.category) {
    parts.push({ category: { slug: { _eq: options.category } } });
  }
  if (options.search?.trim()) {
    const q = options.search.trim();
    parts.push({
      _or: [{ title: { _icontains: q } }, { summary: { _icontains: q } }],
    });
  }
  if (options.featured === true) {
    parts.push({ featured: { _eq: true } });
  }
  if (!parts.length) return undefined;
  if (parts.length === 1) return parts[0];
  return { _and: parts };
}

export function productImageUrl(product: Product): string | null {
  const id = directusFileId(
    product.featured_image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

export function productVariantImageUrl(
  variant: ProductVariant,
): string | null {
  const id = directusFileId(
    variant.featured_image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

export function productCategoryImageUrl(
  category: ProductCategory,
): string | null {
  const id = directusFileId(
    category.image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

function galleryFileId(entry: unknown): string | null {
  if (entry == null) return null;
  if (typeof entry === "string") return directusFileId(entry);
  // Bare junction ids (number) are useless without a nested query — skip
  if (typeof entry !== "object") return null;
  const row = entry as ProductGalleryItem & DirectusFileRef;
  if ("directus_files_id" in row && row.directus_files_id != null) {
    return directusFileId(
      row.directus_files_id as string | DirectusFileRef | null | undefined,
    );
  }
  if ("id" in row && typeof row.id === "string") {
    return directusFileId(row);
  }
  return null;
}

/** Ordered asset URLs for the product gallery (excludes the featured image). */
export function productGalleryUrls(product: Product): string[] {
  const urls: string[] = [];
  for (const entry of product.gallery ?? []) {
    const id = galleryFileId(entry);
    const url = id ? directusAssetUrl(id) : null;
    if (url) urls.push(url);
  }
  return urls;
}

/**
 * Featured image first, then gallery — de-duplicated for detail media UI.
 * When `variant` has a featured image, that URL is prepended (and product
 * featured stays next if different).
 */
export function productMediaUrls(
  product: Product,
  opts?: { variant?: ProductVariant | null },
): string[] {
  const out: string[] = [];
  const variantFeatured = opts?.variant
    ? productVariantImageUrl(opts.variant)
    : null;
  if (variantFeatured) out.push(variantFeatured);
  const featured = productImageUrl(product);
  if (featured && !out.includes(featured)) out.push(featured);
  for (const url of productGalleryUrls(product)) {
    if (!out.includes(url)) out.push(url);
  }
  return out;
}

const AVAILABILITY_LABELS: Record<ProductAvailability, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
  preorder: "Pre-order",
  discontinued: "Discontinued",
};

/**
 * Resolve availability: variant override when set, else product.
 * `null` means availability is unused (not a stocked product / no override).
 */
export function resolveProductAvailability(
  product: Product,
  variant?: ProductVariant | null,
): ProductAvailability | null {
  if (variant?.availability) return variant.availability;
  return product.availability ?? null;
}

/** Human label, or `null` when availability is unused. */
export function formatProductAvailability(
  product: Product,
  variant?: ProductVariant | null,
): string | null {
  const value = resolveProductAvailability(product, variant);
  return value ? AVAILABILITY_LABELS[value] : null;
}

/**
 * Compact storefront price for cards/lists/detail header.
 * With `variant`: that variant’s label/price. Otherwise product, then “From …” over variants.
 */
export function formatProductPrice(
  product: Product,
  opts: {
    currency?: string;
    locale?: string;
    variant?: ProductVariant | null;
  } = {},
): string | null {
  const currency = opts.currency ?? "EUR";
  const locale = opts.locale ?? "en-GB";
  const formatMoney = (amount: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(
      amount,
    );

  const variant = opts.variant;
  if (variant) {
    if (variant.price_label?.trim()) return variant.price_label.trim();
    if (variant.price != null) return formatMoney(Number(variant.price));
  }

  if (product.price_label?.trim()) return product.price_label.trim();
  if (product.price != null) return formatMoney(Number(product.price));

  const variants = product.variants ?? [];
  if (variants.length > 0) {
    const amounts = variants
      .map((v) => (v.price != null ? Number(v.price) : null))
      .filter((n): n is number => n != null && !Number.isNaN(n));
    if (amounts.length > 0) {
      return `From ${formatMoney(Math.min(...amounts))}`;
    }
    const labeled = variants.find((v) => v.price_label?.trim());
    if (labeled?.price_label?.trim()) return labeled.price_label.trim();
    return variants[0]?.label ?? null;
  }
  return null;
}

export async function getProducts(
  options: GetProductsOptions = {},
): Promise<Product[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.products) {
    queryFailed(
      "collections.products missing from lib/dkit/config — re-run `dkit add products`",
    );
    return [];
  }
  const filter = buildProductFilter(options);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.products, {
        filter,
        fields: [...PRODUCT_LIST_FIELDS],
        sort: productSort(options.sort),
        deep: PRODUCT_DEEP,
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    queryFailed(
      `getProducts failed (collection=${collections.products})`,
      err,
    );
    return [];
  }
}

export async function getProductsPage(
  options: GetProductsPageOptions = {},
): Promise<Paginated<Product>> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? DEFAULT_PAGE_SIZE);
  const empty = toPaginated<Product>([], page, limit, 0);
  const client = getDirectus();
  if (!client) return empty;
  if (!collections.products) {
    queryFailed("collections.products missing — re-run `dkit add products`");
    return empty;
  }
  const filter = buildProductFilter(options);
  const sort = productSort(options.sort);
  try {
    const [rows, countRows] = await Promise.all([
      client.request(
        readItems(collections.products, {
          filter,
          fields: [...PRODUCT_LIST_FIELDS],
          sort,
          limit,
          page,
          deep: PRODUCT_DEEP,
        }),
      ),
      client.request(
        aggregate(collections.products, {
          aggregate: { count: "*" },
          query: { filter },
        }),
      ),
    ]);
    return toPaginated(
      rows as Product[],
      page,
      limit,
      aggregateCount(countRows),
    );
  } catch (err) {
    queryFailed("getProductsPage failed", err);
    return empty;
  }
}

export async function getProductBySlug(
  slug: string,
  options: GetProductBySlugOptions = {},
): Promise<Product | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.products) {
    queryFailed("collections.products missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.products, {
        filter,
        // SDK QueryFields does not expand files-M2M `gallery` nested keys
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fields: [...PRODUCT_DETAIL_FIELDS] as any,
        limit: 1,
        deep: PRODUCT_DEEP,
      }),
    );
    return ((rows as unknown as Product[])[0] ?? null);
  } catch (err) {
    queryFailed(
      `getProductBySlug(${slug}) failed (collection=${collections.products})`,
      err,
    );
    return null;
  }
}

export async function getProductById(id: string): Promise<Product | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.products) return null;
  try {
    const row = await client.request(
      readItem(collections.products, id, {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fields: [...PRODUCT_DETAIL_FIELDS] as any,
        deep: PRODUCT_DEEP,
      }),
    );
    return row as unknown as Product;
  } catch (err) {
    queryFailed(`getProductById(${id}) failed`, err);
    return null;
  }
}

export async function getProductCategories(
  options: GetProductCategoriesOptions = {},
): Promise<ProductCategory[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.product_categories) {
    queryFailed(
      "collections.product_categories missing — re-run `dkit add products`",
    );
    return [];
  }
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.product_categories, {
        filter: status,
        fields: [...CATEGORY_FIELDS],
        sort: ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    queryFailed("getProductCategories failed", err);
    return [];
  }
}

export async function getProductCategoryBySlug(
  slug: string,
  options: GetProductCategoriesOptions = {},
): Promise<ProductCategory | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.product_categories) return null;
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.product_categories, {
        filter,
        fields: [...CATEGORY_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    queryFailed(`getProductCategoryBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getProductCategoryById(
  id: string,
): Promise<ProductCategory | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.product_categories) return null;
  try {
    return await client.request(
      readItem(collections.product_categories, id, {
        fields: [...CATEGORY_FIELDS],
      }),
    );
  } catch (err) {
    queryFailed(`getProductCategoryById(${id}) failed`, err);
    return null;
  }
}

export async function getProductsByCategory(
  categorySlug: string,
  options: GetProductsByCategoryOptions = {},
): Promise<Product[]> {
  return getProducts({
    ...options,
    category: categorySlug,
  });
}

export async function getFeaturedProducts(
  options: Omit<GetProductsOptions, "featured"> = {},
): Promise<Product[]> {
  return getProducts({ ...options, featured: true });
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  const client = getDirectus();
  if (!client || !ids.length) return [];
  if (!collections.products) return [];
  try {
    return await client.request(
      readItems(collections.products, {
        filter: {
          _and: [
            { status: { _eq: "published" } },
            { id: { _in: ids } },
          ],
        },
        fields: [...PRODUCT_LIST_FIELDS],
        limit: ids.length,
        deep: PRODUCT_DEEP,
      }),
    );
  } catch (err) {
    queryFailed("getProductsByIds failed", err);
    return [];
  }
}
