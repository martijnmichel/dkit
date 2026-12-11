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
  requireLocaleTranslationBySlug,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  DirectusFileRef,
  GetProductBySlugOptions,
  GetProductCategoriesOptions,
  GetProductsByCategoryOptions,
  GetProductsOptions,
  GetProductsPageOptions,
  Product,
  ProductCategory,
  ProductCategoryRow,
  ProductAvailability,
  ProductGalleryItem,
  ProductRow,
  ProductVariant,
  ProductVariantRow,
} from "./types.multilocale";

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
  ProductCategoryRow,
  ProductCategoryTranslation,
  ProductGalleryItem,
  ProductRow,
  ProductTranslation,
  ProductVariant,
  ProductVariantRow,
  ProductVariantTranslation,
} from "./types.multilocale";
export type { Paginated } from "@/lib/dkit/helpers";

function flattenCategory(
  row: ProductCategoryRow,
  locale: string,
): ProductCategory | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      status: r.status,
      title: t.title,
      slug: t.slug,
      image: r.image ?? null,
      sort: r.sort ?? null,
    }),
    { required: ["title", "slug"] },
  );
}

function flattenVariant(
  row: ProductVariantRow,
  locale: string,
): ProductVariant | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      label: t.label,
      price: r.price ?? null,
      price_label: t.price_label ?? null,
      sku: r.sku ?? null,
      sort: r.sort ?? null,
      featured_image: r.featured_image ?? null,
      availability: r.availability ?? null,
    }),
    { required: ["label"] },
  );
}

function flattenProduct(row: ProductRow, locale: string): Product | null {
  return withLocale(
    row,
    locale,
    (r, t) => {
      let category: Product["category"] = null;
      if (r.category && typeof r.category === "object") {
        category = flattenCategory(r.category, locale);
      } else if (typeof r.category === "string") {
        category = r.category;
      }

      const variants = (r.variants ?? [])
        .map((v) => flattenVariant(v, locale))
        .filter((v): v is ProductVariant => v != null)
        .sort(
          (a, b) =>
            (a.sort ?? 0) - (b.sort ?? 0) || a.label.localeCompare(b.label),
        );

      return {
        id: r.id,
        status: r.status,
        title: t.title,
        slug: t.slug,
        summary: t.summary ?? null,
        body: t.body ?? null,
        featured_image: r.featured_image ?? null,
        gallery: r.gallery ?? null,
        category,
        price: r.price ?? null,
        price_label: t.price_label ?? null,
        featured: r.featured ?? null,
        external_url: r.external_url ?? null,
        availability: r.availability ?? null,
        sort: r.sort ?? null,
        variants,
      };
    },
    { required: ["title", "slug"] },
  );
}

const VARIANT_FIELDS = [
  "id",
  "price",
  "sku",
  "sort",
  "featured_image",
  "availability",
  { translations: ["id", "languages_code", "label", "price_label"] },
] as const;

const CATEGORY_FIELDS = [
  "id",
  "status",
  "image",
  "sort",
  { translations: ["id", "languages_code", "title", "slug"] },
] as const;

const PRODUCT_LIST_FIELDS = [
  "id",
  "status",
  "featured_image",
  "price",
  "featured",
  "external_url",
  "availability",
  "sort",
  "date_created",
  { category: [...CATEGORY_FIELDS] },
  { variants: [...VARIANT_FIELDS] },
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "summary",
      "price_label",
    ],
  },
] as const;

const PRODUCT_DETAIL_FIELDS = [
  "id",
  "status",
  "featured_image",
  "price",
  "featured",
  "external_url",
  "availability",
  "sort",
  "date_created",
  { category: [...CATEGORY_FIELDS] },
  { variants: [...VARIANT_FIELDS] },
  // Nested so Directus returns file UUIDs, not junction row ids
  { gallery: ["id", "directus_files_id", "sort"] },
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "summary",
      "body",
      "price_label",
    ],
  },
] as const;

function productSort(sort?: GetProductsOptions["sort"]): string[] {
  switch (sort) {
    case "title":
      // Title lives on translations — sort after flatten when needed.
      return ["sort", "-date_created"];
    case "price_asc":
      return ["price"];
    case "price_desc":
      return ["-price"];
    case "newest":
      return ["-date_created"];
    case "manual":
    default:
      return ["sort", "-date_created"];
  }
}

function buildProductFilter(
  options: GetProductsOptions,
  locale: string,
): Record<string, unknown> {
  const parts: Record<string, unknown>[] = [requireLocaleTranslation(locale)];
  const status = statusFilter(options.status);
  if (status) parts.push(status);
  if (options.category) {
    parts.push({
      category: requireLocaleTranslationBySlug(locale, options.category),
    });
  }
  if (options.search?.trim()) {
    const q = options.search.trim();
    parts.push({
      translations: {
        _and: [
          { languages_code: { _eq: locale } },
          {
            _or: [
              { title: { _icontains: q } },
              { summary: { _icontains: q } },
            ],
          },
        ],
      },
    });
  }
  if (options.featured === true) {
    parts.push({ featured: { _eq: true } });
  }
  return { _and: parts };
}

function variantsDeep(locale: string) {
  return {
    variants: {
      _sort: ["sort"],
      translations: { _filter: { languages_code: { _eq: locale } } },
    },
    gallery: { _sort: ["sort"] },
    category: {
      translations: { _filter: { languages_code: { _eq: locale } } },
    },
    translations: { _filter: { languages_code: { _eq: locale } } },
  };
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

function sortProducts(
  products: Product[],
  sort?: GetProductsOptions["sort"],
): Product[] {
  if (sort !== "title") return products;
  return [...products].sort((a, b) => a.title.localeCompare(b.title));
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
  const locale = await resolveLocale(options.locale);
  const filter = buildProductFilter(options, locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.products, {
        filter,
        fields: [...PRODUCT_LIST_FIELDS],
        sort: productSort(options.sort),
        deep: variantsDeep(locale),
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    const products = (rows as ProductRow[])
      .map((r) => flattenProduct(r, locale))
      .filter((p): p is Product => p != null);
    return sortProducts(products, options.sort);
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
  const locale = await resolveLocale(options.locale);
  const filter = buildProductFilter(options, locale);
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
          deep: variantsDeep(locale),
        }),
      ),
      client.request(
        aggregate(collections.products, {
          aggregate: { count: "*" },
          query: { filter },
        }),
      ),
    ]);
    let products = (rows as ProductRow[])
      .map((r) => flattenProduct(r, locale))
      .filter((p): p is Product => p != null);
    products = sortProducts(products, options.sort);
    return toPaginated(products, page, limit, aggregateCount(countRows));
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
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = {
    _and: [
      ...(status ? [status] : []),
      requireLocaleTranslationBySlug(locale, slug),
    ],
  };
  try {
    const rows = await client.request(
      readItems(collections.products, {
        filter,
        fields: [...PRODUCT_DETAIL_FIELDS] as any,
        limit: 1,
        deep: variantsDeep(locale),
      }),
    );
    const row = (rows as ProductRow[])[0];
    return row ? flattenProduct(row, locale) : null;
  } catch (err) {
    queryFailed(
      `getProductBySlug(${slug}) failed (collection=${collections.products})`,
      err,
    );
    return null;
  }
}

export async function getProductById(
  id: string,
  options: { locale?: string } = {},
): Promise<Product | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.products) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.products, id, {
        fields: [...PRODUCT_DETAIL_FIELDS] as any,
        deep: variantsDeep(locale),
      }),
    );
    return flattenProduct(row as ProductRow, locale);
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
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = {
    _and: [
      ...(status ? [status] : []),
      requireLocaleTranslation(locale),
    ],
  };
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.product_categories, {
        filter,
        fields: [...CATEGORY_FIELDS],
        sort: ["sort"],
        deep: translationsDeepFilter(locale),
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as ProductCategoryRow[])
      .map((r) => flattenCategory(r, locale))
      .filter((c): c is ProductCategory => c != null)
      .sort(
        (a, b) =>
          (a.sort ?? 0) - (b.sort ?? 0) || a.title.localeCompare(b.title),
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
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = {
    _and: [
      ...(status ? [status] : []),
      requireLocaleTranslationBySlug(locale, slug),
    ],
  };
  try {
    const rows = await client.request(
      readItems(collections.product_categories, {
        filter,
        fields: [...CATEGORY_FIELDS],
        limit: 1,
        deep: translationsDeepFilter(locale),
      }),
    );
    const row = (rows as ProductCategoryRow[])[0];
    return row ? flattenCategory(row, locale) : null;
  } catch (err) {
    queryFailed(`getProductCategoryBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getProductCategoryById(
  id: string,
  options: { locale?: string } = {},
): Promise<ProductCategory | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.product_categories) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.product_categories, id, {
        fields: [...CATEGORY_FIELDS],
        deep: translationsDeepFilter(locale),
      }),
    );
    return flattenCategory(row as ProductCategoryRow, locale);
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

export async function getProductsByIds(
  ids: string[],
  options: { locale?: string } = {},
): Promise<Product[]> {
  const client = getDirectus();
  if (!client || !ids.length) return [];
  if (!collections.products) return [];
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.products, {
        filter: {
          _and: [
            { status: { _eq: "published" } },
            { id: { _in: ids } },
            requireLocaleTranslation(locale),
          ],
        },
        fields: [...PRODUCT_LIST_FIELDS],
        limit: ids.length,
        deep: variantsDeep(locale),
      }),
    );
    const byId = new Map(
      (rows as ProductRow[])
        .map((r) => flattenProduct(r, locale))
        .filter((p): p is Product => p != null)
        .map((p) => [p.id, p] as const),
    );
    return ids.map((id) => byId.get(id)).filter((p): p is Product => p != null);
  } catch (err) {
    queryFailed("getProductsByIds failed", err);
    return [];
  }
}
