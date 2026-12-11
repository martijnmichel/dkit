import fs from "node:fs";
import path from "node:path";
import { loadModuleSeed, type SeedBundle } from "@/lib/preview/seeds";
import { itemSourceRoot, registryRoot } from "@/lib/registry";
import { SITE } from "@/lib/seo";

const MIME: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

/**
 * Map seed file ids → URLs for Sandpack.
 * Inline only tiny SVGs/icons. Raster seed photos must be a **public HTTPS**
 * origin — Sandpack runs on `*.codesandbox.io` and cannot fetch localhost
 * (Private Network Access); inlining JPEGs blanks the Nodebox worker.
 *
 * Origin resolution (first match):
 * 1. `opts.origin` / `NEXT_PUBLIC_PREVIEW_ORIGIN` (non-localhost) — set by
 *    `pnpm dev:www` via Cloudflare quick tunnel, or manually
 * 2. `SITE.url` (production `dkit.run`)
 */
const INLINE_ASSET_MAX_BYTES = 4_000;

/** Public HTTPS origin for Sandpack seed assets (never localhost). */
export function previewAssetOrigin(override?: string): string {
  const candidate = (override || process.env.NEXT_PUBLIC_PREVIEW_ORIGIN || "")
    .trim()
    .replace(/\/$/, "");
  if (candidate && !/localhost|127\.0\.0\.1/i.test(candidate)) return candidate;
  return SITE.url.replace(/\/$/, "");
}

export function buildSeedAssetMap(
  moduleId: string,
  opts: { origin?: string } = {},
): Record<string, string> {
  const seed = loadModuleSeed(moduleId);
  const map: Record<string, string> = {};
  if (!seed?.files?.length) return map;

  const moduleDir = itemSourceRoot("modules", moduleId);
  if (!moduleDir) return map;
  const servicesDir = path.join(moduleDir, "services");
  const site = previewAssetOrigin(opts.origin);

  for (const file of seed.files) {
    if (!file.id || !file.filename_download) continue;
    const abs = file.path
      ? path.resolve(servicesDir, file.path)
      : path.join(servicesDir, "assets", file.filename_download);
    const ext = path.extname(abs).toLowerCase();
    const canInline =
      abs.startsWith(path.resolve(servicesDir)) &&
      fs.existsSync(abs) &&
      fs.statSync(abs).size < INLINE_ASSET_MAX_BYTES &&
      (ext === ".svg" || ext === ".gif");
    if (canInline) {
      const mime = MIME[ext] ?? "application/octet-stream";
      const b64 = fs.readFileSync(abs).toString("base64");
      map[file.id] = `data:${mime};base64,${b64}`;
      continue;
    }
    map[file.id] = `${site}/preview/${moduleId}/${file.filename_download}`;
  }
  return map;
}

export function buildClientMockSource(
  assetMap: Record<string, string> = {},
): string {
  const assetsJson = JSON.stringify(assetMap);
  return `export type DirectusFileRef = { id: string };

const SEED_ASSETS: Record<string, string> = ${assetsJson};

export function getDirectus() {
  return null;
}

export function getDirectusServer() {
  return null;
}

export function directusFileId(
  value: string | DirectusFileRef | null | undefined,
): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.id ?? null;
}

export function directusAssetUrl(fileId: string): string | null {
  if (!fileId) return null;
  if (SEED_ASSETS[fileId]) return SEED_ASSETS[fileId];
  return \`https://picsum.photos/seed/\${encodeURIComponent(fileId)}/640/360\`;
}

export function createItem() {
  throw new Error("createItem is not available in preview");
}
export function readItem() {
  throw new Error("readItem is not available in preview");
}
export function readItems() {
  throw new Error("readItems is not available in preview");
}
export function readSingleton() {
  throw new Error("readSingleton is not available in preview");
}
`;
}

export function buildSettingsMockSource(): string {
  const seed = loadModuleSeed("settings");
  const json = JSON.stringify(seed ?? { items: {} });

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

const SEED = ${json} as const;

const SOCIAL_PLATFORM_LABELS: Record<string, string> = {
  x: "X",
  github: "GitHub",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  facebook: "Facebook",
  youtube: "YouTube",
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  discord: "Discord",
  tiktok: "TikTok",
  threads: "Threads",
  email: "Email",
  website: "Website",
  other: "Link",
};

export function getSettings() {
  const row = (SEED.items?.site_settings ?? [])[0] ?? null;
  return row ? { ...row } : null;
}

export function getSetting(key: string) {
  return getSettings()?.[key];
}

export function isFeatureEnabled(flag: string) {
  return Boolean(getSettings()?.feature_flags?.[flag]);
}

export function isMaintenanceMode() {
  return Boolean(getSettings()?.maintenance_mode);
}

export function siteLogoUrl(settings: any) {
  if (!settings) return null;
  const id = directusFileId(settings.logo);
  return id ? directusAssetUrl(id) : null;
}

export function siteFaviconUrl(settings: any) {
  if (!settings) return null;
  const id = directusFileId(settings.favicon) ?? directusFileId(settings.logo);
  return id ? directusAssetUrl(id) : null;
}

export function siteOgImageUrl(settings: any) {
  if (!settings) return null;
  const id = directusFileId(settings.og_image) ?? directusFileId(settings.logo);
  return id ? directusAssetUrl(id) : null;
}

export function siteSocialLinks(settings: any) {
  const rows = settings?.social_links;
  if (!Array.isArray(rows)) return [];
  return rows.filter((row: any) => row?.platform && typeof row.href === "string" && row.href.trim());
}

export function socialLinkLabel(link: any) {
  const override = link.label?.trim();
  if (override) return override;
  return SOCIAL_PLATFORM_LABELS[link.platform] ?? SOCIAL_PLATFORM_LABELS.other;
}

export function isExternalSocialHref(href: string) {
  return /^https?:\\/\\//i.test(href) || href.startsWith("//") || href.startsWith("mailto:");
}

export function socialLinkProps(link: any) {
  const external = isExternalSocialHref(link.href);
  return {
    href: link.href,
    "aria-label": socialLinkLabel(link),
    ...(external && !link.href.startsWith("mailto:")
      ? { target: "_blank", rel: "noopener noreferrer" }
      : {}),
  };
}

export function buildSiteMetadata(settings: any, options: any = {}) {
  const siteName = settings?.site_name?.trim() || "Site";
  return {
    title: options.title || siteName,
    description: options.description ?? settings?.tagline ?? undefined,
  };
}

export async function getSiteMetadata(options: any = {}) {
  return buildSiteMetadata(getSettings(), options);
}
`;
}

export function buildBlogMockSource(): string {
  const seed = loadModuleSeed("blog");
  const json = JSON.stringify(seed ?? { items: {}, files: [] });

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

const SEED = ${json} as const;

function authorsById() {
  const map = new Map<string, any>();
  for (const row of SEED.items?.authors ?? []) map.set(String(row.id), row);
  return map;
}

function categoriesById() {
  const map = new Map<string, any>();
  for (const row of SEED.items?.categories ?? []) map.set(String(row.id), row);
  return map;
}

function hydrate(row: any) {
  const authors = authorsById();
  const categories = categoriesById();
  const junctions = SEED.items?.posts_categories ?? [];
  const authorId = typeof row.author === "string" ? row.author : row.author?.id;
  const catIds = junctions
    .filter((j: any) => String(j.posts_id) === String(row.id))
    .map((j: any) => String(j.categories_id));
  return {
    ...row,
    author: authorId ? authors.get(authorId) ?? authorId : null,
    categories: catIds.map((id: string) => categories.get(id)).filter(Boolean),
  };
}

export function authorName(post: any): string | null {
  return typeof post.author === "object" && post.author?.name ? post.author.name : null;
}
export function authorAvatarUrl(post: any): string | null {
  if (typeof post.author !== "object" || !post.author) return null;
  const id = directusFileId(post.author.avatar);
  return id ? directusAssetUrl(id) : null;
}
export function featuredImageUrl(post: any): string | null {
  const id = directusFileId(post.featured_image);
  return id ? directusAssetUrl(id) : null;
}
export function normalizeCategories(raw: any): any[] {
  return Array.isArray(raw) ? raw.filter((c) => c && typeof c === "object" && "id" in c) : [];
}

export function getBlogPosts(options: { status?: string | null; limit?: number; category?: string } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let rows = (SEED.items?.posts ?? []).map(hydrate);
  if (status !== null) rows = rows.filter((r: any) => r.status === status);
  if (options.category) {
    rows = rows.filter((p: any) =>
      normalizeCategories(p.categories).some((c: any) => c.slug === options.category),
    );
  }
  rows.sort((a: any, b: any) => String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")));
  if (options.limit != null) rows = rows.slice(0, options.limit);
  return rows;
}
export function getBlogPostsPage(options: {
  status?: string | null;
  limit?: number;
  page?: number;
  category?: string;
} = {}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? 12);
  const all = getBlogPosts({ status: options.status, category: options.category });
  const total = all.length;
  const start = (page - 1) * limit;
  return {
    data: all.slice(start, start + limit),
    pagination: {
      page,
      limit,
      total,
      hasMore: page * limit < total,
    },
  };
}
export type BlogPost = any;
export type Paginated<T> = {
  data: T[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
};
export function getBlogPostBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  const row = (SEED.items?.posts ?? []).find((r: any) => {
    if (r.slug !== slug) return false;
    if (status === null) return true;
    return r.status === status;
  });
  return row ? hydrate(row) : null;
}
export function getBlogPostById(id: string) {
  const row = (SEED.items?.posts ?? []).find((r: any) => String(r.id) === id);
  return row ? hydrate(row) : null;
}
export function getBlogAuthors(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let rows = [...(SEED.items?.authors ?? [])];
  if (status !== null) rows = rows.filter((r: any) => r.status === status);
  if (options.limit != null) rows = rows.slice(0, options.limit);
  return rows;
}
export function getBlogAuthorBySlug(slug: string) {
  return (SEED.items?.authors ?? []).find((r: any) => r.status === "published" && r.slug === slug) ?? null;
}
export function getBlogAuthorById(id: string) {
  return authorsById().get(id) ?? null;
}
export function getBlogCategories(options: { limit?: number } = {}) {
  let rows = [...(SEED.items?.categories ?? [])];
  if (options.limit != null) rows = rows.slice(0, options.limit);
  return rows;
}
export function getBlogCategoryBySlug(slug: string) {
  return (SEED.items?.categories ?? []).find((r: any) => r.slug === slug) ?? null;
}
export function getBlogCategoryById(id: string) {
  return categoriesById().get(id) ?? null;
}
export function getBlogPostsByCategorySlug(categorySlug: string, options: { limit?: number } = {}) {
  return getBlogPosts({ ...options, category: categorySlug });
}
`;
}

export function buildPagesMockSource(): string {
  const seed = loadModuleSeed("pages");
  const json = JSON.stringify(seed ?? { items: {} });
  return `const SEED = ${json} as const;

function pages() {
  return (SEED.items?.pages ?? []) as any[];
}

export function getPages(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let rows = pages();
  if (status !== null) rows = rows.filter((p) => p.status === status);
  rows.sort((a, b) => String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")));
  if (options.limit != null) rows = rows.slice(0, options.limit);
  return rows;
}
export function getPageBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  return pages().find((p) => {
    if (p.slug !== slug) return false;
    if (status === null) return true;
    return p.status === status;
  }) ?? null;
}
export function getPageById(id: string) {
  return pages().find((p) => p.id === id) ?? null;
}
`;
}

export function buildContactMockSource(): string {
  return `export type ContactFormState = { ok: boolean; error?: string };

export async function createContactSubmission(_input?: {
  name: string;
  email: string;
  message: string;
}) {
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true as const, id: "preview" };
}
export async function submitContactForm(
  _prev: ContactFormState,
  _formData: FormData,
): Promise<ContactFormState> {
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true };
}
`;
}

export function buildProjectsMockSource(): string {
  const seed = loadModuleSeed("projects");
  const json = JSON.stringify(seed ?? { items: {} });

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

const SEED = ${json} as const;

function rows() {
  return [...(SEED.items?.projects ?? [])] as any[];
}

export function projectImageUrl(project: any): string | null {
  const id = directusFileId(project?.featured_image);
  return id ? directusAssetUrl(id) : null;
}

export function getProjects(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = rows();
  if (status !== null) list = list.filter((r) => r.status === status);
  list.sort((a, b) => {
    const sa = a.sort ?? 0;
    const sb = b.sort ?? 0;
    if (sa !== sb) return sa - sb;
    return String(b.completed_on ?? "").localeCompare(String(a.completed_on ?? ""));
  });
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getProjectsPage(options: {
  status?: string | null;
  limit?: number;
  page?: number;
} = {}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? 12);
  const all = getProjects({ status: options.status });
  const total = all.length;
  const start = (page - 1) * limit;
  return {
    data: all.slice(start, start + limit),
    pagination: {
      page,
      limit,
      total,
      hasMore: page * limit < total,
    },
  };
}
export type Project = any;
export type Paginated<T> = {
  data: T[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
};

export function getProjectBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  return rows().find((r) => {
    if (r.slug !== slug) return false;
    if (status === null) return true;
    return r.status === status;
  }) ?? null;
}

export function getProjectById(id: string) {
  return rows().find((r) => String(r.id) === id) ?? null;
}
`;
}

export function buildServicesMockSource(): string {
  const seed = loadModuleSeed("services");
  const json = JSON.stringify(seed ?? { items: {} });

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

const SEED = ${json} as const;

function rows() {
  return [...(SEED.items?.services ?? [])] as any[];
}

export function serviceImageUrl(service: any): string | null {
  const id = directusFileId(service?.image);
  return id ? directusAssetUrl(id) : null;
}

export function getServices(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = rows();
  if (status !== null) list = list.filter((r) => r.status === status);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.title ?? "").localeCompare(String(b.title ?? "")));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getServicesPage(options: {
  status?: string | null;
  limit?: number;
  page?: number;
} = {}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? 12);
  const all = getServices({ status: options.status });
  const total = all.length;
  const start = (page - 1) * limit;
  return {
    data: all.slice(start, start + limit),
    pagination: {
      page,
      limit,
      total,
      hasMore: page * limit < total,
    },
  };
}
export type Service = any;
export type Paginated<T> = {
  data: T[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
};

export function getServiceBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  return rows().find((r) => {
    if (r.slug !== slug) return false;
    if (status === null) return true;
    return r.status === status;
  }) ?? null;
}

export function getServiceById(id: string) {
  return rows().find((r) => String(r.id) === id) ?? null;
}
`;
}

export function buildProductsMockSource(): string {
  const seed = loadModuleSeed("products");
  const json = JSON.stringify(seed ?? { items: {} });

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

const SEED = ${json} as const;

function products() {
  return [...(SEED.items?.products ?? [])] as any[];
}
function categories() {
  return [...(SEED.items?.product_categories ?? [])] as any[];
}
function variants() {
  return [...(SEED.items?.product_variants ?? [])] as any[];
}
function productFiles() {
  return [...(SEED.items?.products_files ?? [])] as any[];
}

function withRelations(row: any) {
  const cats = categories();
  const vars = variants()
    .filter((v) => v.product === row.id)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const gallery = productFiles()
    .filter((f) => f.products_id === row.id)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const category =
    typeof row.category === "string"
      ? cats.find((c) => c.id === row.category) ?? row.category
      : row.category;
  return { ...row, category, variants: vars, gallery };
}

export function productImageUrl(product: any): string | null {
  const id = directusFileId(product?.featured_image ?? product?.image);
  return id ? directusAssetUrl(id) : null;
}

export function productCategoryImageUrl(category: any): string | null {
  const id = directusFileId(category?.image);
  return id ? directusAssetUrl(id) : null;
}

export function productGalleryUrls(product: any): string[] {
  const urls: string[] = [];
  for (const entry of product?.gallery ?? []) {
    if (entry == null || typeof entry === "number") continue;
    const file =
      typeof entry === "string"
        ? entry
        : entry.directus_files_id ??
          (typeof entry.id === "string" ? entry : null);
    const id = directusFileId(file);
    const url = id ? directusAssetUrl(id) : null;
    if (url) urls.push(url);
  }
  return urls;
}

export function productVariantImageUrl(variant: any): string | null {
  return productImageUrl(variant);
}

export function productMediaUrls(
  product: any,
  opts?: { variant?: any },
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

export function formatProductPrice(
  product: any,
  opts: { variant?: any } = {},
): string | null {
  const variant = opts.variant;
  if (variant) {
    if (variant.price_label) return variant.price_label;
    if (variant.price != null) return \`€\${variant.price}\`;
  }
  if (product?.price_label) return product.price_label;
  if (product?.price != null) return \`€\${product.price}\`;
  const vars = product?.variants ?? [];
  if (vars.length) {
    const amounts = vars
      .map((v: any) => (v.price != null ? Number(v.price) : null))
      .filter((n: number | null): n is number => n != null && !Number.isNaN(n));
    if (amounts.length) return \`From €\${Math.min(...amounts)}\`;
    const labeled = vars.find((v: any) => v.price_label);
    if (labeled?.price_label) return labeled.price_label;
    return vars[0]?.label ?? null;
  }
  return null;
}

const AVAILABILITY_LABELS: Record<string, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
  preorder: "Pre-order",
  discontinued: "Discontinued",
};

export function resolveProductAvailability(
  product: any,
  variant?: any,
): string | null {
  if (variant?.availability) return variant.availability;
  return product?.availability ?? null;
}

export function formatProductAvailability(
  product: any,
  variant?: any,
): string | null {
  const key = resolveProductAvailability(product, variant);
  return key ? (AVAILABILITY_LABELS[key] ?? null) : null;
}

export function getProducts(options: {
  status?: string | null;
  limit?: number;
  category?: string;
  search?: string;
  sort?: string;
  featured?: boolean;
} = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = products().map(withRelations);
  if (status !== null) list = list.filter((r) => r.status === status);
  if (options.category) {
    list = list.filter((r) => {
      const slug = typeof r.category === "object" ? r.category?.slug : null;
      const id = typeof r.category === "object" ? r.category?.id : r.category;
      return slug === options.category || id === options.category;
    });
  }
  if (options.search?.trim()) {
    const q = options.search.trim().toLowerCase();
    list = list.filter(
      (r) =>
        String(r.title ?? "").toLowerCase().includes(q) ||
        String(r.summary ?? "").toLowerCase().includes(q),
    );
  }
  if (options.featured === true) list = list.filter((r) => r.featured);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.title ?? "").localeCompare(String(b.title ?? "")));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getProductsPage(options: {
  status?: string | null;
  limit?: number;
  page?: number;
  category?: string;
  search?: string;
  sort?: string;
} = {}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? 12);
  const all = getProducts(options);
  const total = all.length;
  const start = (page - 1) * limit;
  return {
    data: all.slice(start, start + limit),
    pagination: { page, limit, total, hasMore: page * limit < total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export function getProductBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  const row = products().map(withRelations).find((r) => {
    if (r.slug !== slug) return false;
    if (status === null) return true;
    return r.status === status;
  });
  return row ?? null;
}

export function getProductById(id: string) {
  return products().map(withRelations).find((r) => String(r.id) === id) ?? null;
}

export function getProductCategories(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = categories();
  if (status !== null) list = list.filter((r) => r.status === status);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getProductCategoryBySlug(slug: string) {
  return categories().find((c) => c.slug === slug) ?? null;
}

export function getProductsByCategory(categorySlug: string, options: { limit?: number } = {}) {
  return getProducts({ ...options, category: categorySlug });
}

export function getFeaturedProducts(options: { limit?: number } = {}) {
  return getProducts({ ...options, featured: true });
}

export function getProductsByIds(ids: string[]) {
  const set = new Set(ids);
  return getProducts({ status: "published" }).filter((p) => set.has(p.id));
}

export type Product = any;
export type Paginated<T> = {
  data: T[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean; totalPages?: number };
};
`;
}

export function buildCartMockSource(): string {
  return `import {
  DEFAULT_CART_SETTINGS,
  computeCartTotalsFromItems,
  type CartSettings,
} from "./cart.types";

export type CheckoutResult =
  | { status: "noop" }
  | { status: "empty" }
  | { status: "ok" }
  | { status: "redirect"; url: string }
  | { status: "error"; message: string };

let MEM: { id: string; qty: number; productId: string; variantId?: string | null; title: string; variantLabel?: string | null }[] = [
  {
    id: "item-1",
    qty: 1,
    productId: "a10d0000-0000-4000-8000-000000000001",
    variantId: null,
    title: "Sample wireless headphones",
    variantLabel: null,
  },
];

export async function getCartSettings(): Promise<CartSettings> {
  return { ...DEFAULT_CART_SETTINGS };
}

export async function getCart() {
  if (!MEM.length) return null;
  return {
    id: "preview-cart",
    token: "preview",
    status: "open",
    items: MEM.map((row) => ({
      id: row.id,
      qty: row.qty,
      product: {
        id: row.productId,
        title: row.title,
        slug: "preview",
        price: 58.99,
        featured_image: null,
      },
      variant: row.variantId
        ? { id: row.variantId, label: row.variantLabel ?? "Option", price: 58.99 }
        : null,
    })),
  };
}

export async function getCartTotals(cart?: Awaited<ReturnType<typeof getCart>>) {
  const resolved = cart === undefined ? await getCart() : cart;
  return computeCartTotalsFromItems(resolved?.items, await getCartSettings());
}

export async function addCartItem(input: {
  productId: string;
  variantId?: string | null;
  qty?: number;
}) {
  const existing = MEM.find(
    (r) => r.productId === input.productId && (r.variantId ?? null) === (input.variantId ?? null),
  );
  if (existing) existing.qty += input.qty ?? 1;
  else {
    MEM.push({
      id: "item-" + String(MEM.length + 1),
      qty: input.qty ?? 1,
      productId: input.productId,
      variantId: input.variantId ?? null,
      title: "Sample product",
      variantLabel: input.variantId ? "Option" : null,
    });
  }
  return { ok: true as const, cart: await getCart() };
}

export async function updateCartItemQty(itemId: string, qty: number) {
  if (qty < 1) MEM = MEM.filter((r) => r.id !== itemId);
  else {
    const row = MEM.find((r) => r.id === itemId);
    if (row) row.qty = qty;
  }
  return { ok: true as const, cart: await getCart() };
}

export async function removeCartItem(itemId: string) {
  return updateCartItemQty(itemId, 0);
}

export async function createOrderFromCart() {
  return { ok: true as const, orderId: "preview-order" };
}

export async function markCartConverted() {}
`;
}

export function buildCartCheckoutMockSource(): string {
  return `"use server";
import { getCart, type CheckoutResult } from "@/lib/dkit/cart";

export async function checkoutAction(): Promise<CheckoutResult> {
  const cart = await getCart();
  if (!cart?.items?.length) return { status: "empty" };
  return { status: "noop" };
}
`;
}

export function buildProductsCartPeersMockSource(cart = false): string {
  if (cart) {
    return `export { CartAddButton } from "@/components/dkit/cart/add-button";
export const cartInstalled = true;
`;
  }
  return `export function CartAddButton() { return null; }
export const cartInstalled = false;
`;
}

export function buildTestimonialsMockSource(): string {
  const seed = loadModuleSeed("testimonials");
  const json = JSON.stringify(seed ?? { items: {} });

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

const SEED = ${json} as const;

function rows() {
  return [...(SEED.items?.testimonials ?? [])] as any[];
}

export function testimonialAvatarUrl(item: any): string | null {
  const id = directusFileId(item?.avatar);
  return id ? directusAssetUrl(id) : null;
}

export function getTestimonials(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = rows();
  if (status !== null) list = list.filter((r) => r.status === status);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.author_name ?? "").localeCompare(String(b.author_name ?? "")));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getTestimonialById(id: string) {
  return rows().find((r) => String(r.id) === id) ?? null;
}
`;
}

export function buildTeamMockSource(): string {
  const seed = loadModuleSeed("team");
  const json = JSON.stringify(seed ?? { items: {} });

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

const SEED = ${json} as const;

function rows() {
  return [...(SEED.items?.team_members ?? [])] as any[];
}

export function teamMemberPhotoUrl(member: any): string | null {
  const id = directusFileId(member?.photo);
  return id ? directusAssetUrl(id) : null;
}

export function getTeamMembers(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = rows();
  if (status !== null) list = list.filter((r) => r.status === status);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.name ?? "").localeCompare(String(b.name ?? "")));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getTeamMemberBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  return rows().find((r) => {
    if (r.slug !== slug) return false;
    if (status === null) return true;
    return r.status === status;
  }) ?? null;
}

export function getTeamMemberById(id: string) {
  return rows().find((r) => String(r.id) === id) ?? null;
}
`;
}

export function buildLocationsMockSource(): string {
  const seed = loadModuleSeed("locations");
  const json = JSON.stringify(seed ?? { items: {} });

  return `const SEED = ${json} as const;

function rows() {
  return [...(SEED.items?.locations ?? [])] as any[];
}

export function getLocations(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = rows();
  if (status !== null) list = list.filter((r) => r.status === status);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.name ?? "").localeCompare(String(b.name ?? "")));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getLocationBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  return rows().find((r) => {
    if (r.slug !== slug) return false;
    if (status === null) return true;
    return r.status === status;
  }) ?? null;
}

export function getLocationById(id: string) {
  return rows().find((r) => String(r.id) === id) ?? null;
}
`;
}

export function buildCareersMockSource(): string {
  const seed = loadModuleSeed("careers");
  const json = JSON.stringify(seed ?? { items: {} });

  return `const SEED = ${json} as const;

function rows() {
  return [...(SEED.items?.jobs ?? [])] as any[];
}

export function getCareersJobs(options: { status?: string | null; limit?: number } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = rows();
  if (status !== null) list = list.filter((r) => r.status === status);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getCareersJobBySlug(slug: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  return rows().find((r) => {
    if (r.slug !== slug) return false;
    if (status === null) return true;
    return r.status === status;
  }) ?? null;
}

export function getCareersJobById(id: string) {
  return rows().find((r) => String(r.id) === id) ?? null;
}

export const getJobs = getCareersJobs;
export const getJobBySlug = getCareersJobBySlug;
export const getJobById = getCareersJobById;

export type CareersApplicationFormState = { ok: boolean; error?: string };

export async function createCareersApplication(_input?: Record<string, unknown>) {
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true as const, id: "preview" };
}

export async function submitCareersApplication(
  _prev: CareersApplicationFormState,
  _formData: FormData,
): Promise<CareersApplicationFormState> {
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true };
}
`;
}

export function buildBookingMockSource(): string {
  return `export type BookingFormState = { ok: boolean; error?: string };

export async function createBookingSubmission(_input?: Record<string, unknown>) {
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true as const, id: "preview" };
}
export async function submitBookingForm(
  _prev: BookingFormState,
  _formData: FormData,
): Promise<BookingFormState> {
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true };
}
`;
}

export function buildFaqMockSource(): string {
  const seed = loadModuleSeed("faq");
  const json = JSON.stringify(seed ?? { items: {} });

  return `const SEED = ${json} as const;

function rows() {
  return [...(SEED.items?.faq_items ?? [])] as any[];
}

export function getFaqItems(options: {
  status?: string | null;
  limit?: number;
  category?: string;
} = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let list = rows();
  if (status !== null) list = list.filter((r) => r.status === status);
  if (options.category) list = list.filter((r) => r.category === options.category);
  list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.question ?? "").localeCompare(String(b.question ?? "")));
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getFaqItemById(id: string) {
  return rows().find((r) => String(r.id) === id) ?? null;
}
`;
}

export function buildMenuMockSource(): string {
  const seed = loadModuleSeed("menu");
  const json = JSON.stringify(seed ?? { items: {} });

  return `const SEED = ${json} as const;

function sortRows<T extends { sort?: number | null; title?: string }>(rows: T[]) {
  return [...rows].sort(
    (a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.title ?? "").localeCompare(String(b.title ?? "")),
  );
}

function allergens() {
  return [...(SEED.items?.allergens ?? [])] as any[];
}
function dietary() {
  return [...(SEED.items?.dietary ?? [])] as any[];
}
function menus() {
  return [...(SEED.items?.menus ?? [])] as any[];
}
function sections() {
  return [...(SEED.items?.menu_sections ?? [])] as any[];
}
function items() {
  return [...(SEED.items?.menu_items ?? [])] as any[];
}
function variants() {
  return [...(SEED.items?.menu_item_variants ?? [])] as any[];
}
function itemAllergens() {
  return [...(SEED.items?.menu_items_allergens ?? [])] as any[];
}
function itemDietary() {
  return [...(SEED.items?.menu_items_dietary ?? [])] as any[];
}

function enrichItem(row: any) {
  const allergenIds = itemAllergens()
    .filter((j) => j.menu_items_id === row.id)
    .map((j) => j.allergens_id);
  const dietaryIds = itemDietary()
    .filter((j) => j.menu_items_id === row.id)
    .map((j) => j.dietary_id);
  const section = sections().find((s) => s.id === row.section);
  const menu = section
    ? menus().find((m) => m.id === section.menu)
    : null;
  return {
    ...row,
    section: section
      ? {
          id: section.id,
          title: section.title,
          slug: section.slug,
          menu: menu
            ? {
                id: menu.id,
                title: menu.title,
                slug: menu.slug,
                currency: menu.currency,
              }
            : section.menu,
        }
      : row.section,
    allergens: allergens().filter((a) => allergenIds.includes(a.id)),
    dietary: dietary().filter((d) => dietaryIds.includes(d.id)),
    variants: sortRows(variants().filter((v) => v.item === row.id).map((v) => ({
      id: v.id,
      label: v.label,
      price: v.price,
      price_label: v.price_label,
      sort: v.sort,
    }))),
  };
}

function statusOk(row: any, status?: string | null) {
  if (status === null) return true;
  return row.status === (status ?? "published");
}

export function formatMenuMoney(amount: number, currency: string, locale?: string) {
  const code = String(currency || "").trim().toUpperCase();
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: code }).format(amount);
  } catch {
    return \`\${amount} \${code}\`;
  }
}

export function menuCurrencyFromItem(item: any): string | null {
  const menu = item?.section?.menu;
  if (menu && typeof menu === "object") return menu.currency?.trim?.() || null;
  return null;
}

export function formatMenuItemPrice(item: any, options: { currency?: string | null; locale?: string } = {}) {
  const currency = options.currency?.trim?.() || menuCurrencyFromItem(item) || null;
  const formatAmount = (n: number) =>
    currency ? formatMenuMoney(n, currency, options.locale) : String(n);
  const vars = item.variants ?? [];
  if (vars.length > 0) {
    return vars
      .map((v: any) => {
        if (v.price_label?.trim?.()) return \`\${v.label} \${v.price_label.trim()}\`;
        if (v.price != null) return \`\${v.label} \${formatAmount(v.price)}\`;
        return v.label;
      })
      .join(" · ");
  }
  if (item.price_label?.trim?.()) return item.price_label.trim();
  if (item.price != null) return formatAmount(item.price);
  return null;
}

export function menuItemImageUrl(_item: any): string | null {
  return null;
}

export function getMenus(options: { status?: string | null; limit?: number } = {}) {
  let list = menus().filter((r) => statusOk(r, options.status));
  list = sortRows(list);
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getMenuBySlug(slug: string, options: { status?: string | null } = {}) {
  return getMenus(options).find((m) => m.slug === slug) ?? null;
}

export function getMenuById(id: string) {
  return menus().find((m) => m.id === id) ?? null;
}

export function getMenuTree(slugOrId: string, options: { status?: string | null } = {}) {
  const menu =
    getMenuBySlug(slugOrId, options) ??
    (statusOk(getMenuById(slugOrId) ?? {}, options.status)
      ? getMenuById(slugOrId)
      : null);
  if (!menu) return null;
  const secs = sortRows(
    sections().filter((s) => s.menu === menu.id && statusOk(s, options.status)),
  ).map((section) => ({
    ...section,
    items: sortRows(
      items()
        .filter((i) => i.section === section.id && statusOk(i, options.status))
        .map(enrichItem),
    ),
  }));
  return { ...menu, sections: secs };
}

export function getMenuSections(options: {
  status?: string | null;
  limit?: number;
  menu?: string;
} = {}) {
  let list = sections().filter((s) => statusOk(s, options.status));
  if (options.menu) {
    const menu = getMenuBySlug(options.menu, { status: null });
    list = list.filter((s) => s.menu === menu?.id);
  }
  list = sortRows(list);
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getMenuSectionBySlug(
  slug: string,
  options: { status?: string | null; menu?: string } = {},
) {
  return (
    getMenuSections(options).find((s) => s.slug === slug) ?? null
  );
}

export function getMenuSectionById(id: string) {
  return sections().find((s) => s.id === id) ?? null;
}

export function getMenuItems(options: {
  status?: string | null;
  limit?: number;
  menu?: string;
  section?: string;
  featured?: boolean;
  allergen?: string;
  dietary?: string;
} = {}) {
  let list = items().filter((i) => statusOk(i, options.status)).map(enrichItem);
  if (options.menu) {
    const menu = getMenuBySlug(options.menu, { status: null });
    const sectionIds = new Set(
      sections().filter((s) => s.menu === menu?.id).map((s) => s.id),
    );
    list = list.filter((i) => sectionIds.has(i.section));
  }
  if (options.section) {
    const section = getMenuSectionBySlug(options.section, {
      status: null,
      menu: options.menu,
    });
    list = list.filter((i) => i.section === section?.id);
  }
  if (options.featured === true) list = list.filter((i) => i.featured === true);
  if (options.featured === false) list = list.filter((i) => !i.featured);
  if (options.allergen) {
    list = list.filter((i) =>
      (i.allergens ?? []).some((a: any) => a.slug === options.allergen),
    );
  }
  if (options.dietary) {
    list = list.filter((i) =>
      (i.dietary ?? []).some((d: any) => d.slug === options.dietary),
    );
  }
  list = sortRows(list);
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getMenuItemBySlug(slug: string, options: { status?: string | null } = {}) {
  return getMenuItems(options).find((i) => i.slug === slug) ?? null;
}

export function getMenuItemById(id: string) {
  const row = items().find((i) => i.id === id);
  return row ? enrichItem(row) : null;
}

export function getMenuAllergens(options: { limit?: number } = {}) {
  let list = sortRows(allergens());
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getMenuAllergenBySlug(slug: string) {
  return allergens().find((a) => a.slug === slug) ?? null;
}

export function getMenuAllergenById(id: string) {
  return allergens().find((a) => a.id === id) ?? null;
}

export function getMenuDietary(options: { limit?: number } = {}) {
  let list = sortRows(dietary());
  if (options.limit != null) list = list.slice(0, options.limit);
  return list;
}

export function getMenuDietaryBySlug(slug: string) {
  return dietary().find((d) => d.slug === slug) ?? null;
}

export function getMenuDietaryById(id: string) {
  return dietary().find((d) => d.id === id) ?? null;
}
`;
}

function loadPageBuilderCompanionSeed(peer: string): SeedBundle | null {
  const dir = itemSourceRoot("modules", "page-builder");
  if (!dir) return null;
  const file = path.join(dir, "services", "companions", `${peer}.seed.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8")) as SeedBundle;
}

function mergeSeedItems(
  base: Record<string, Record<string, unknown>[]> | null | undefined,
  extra: SeedBundle | null,
): Record<string, Record<string, unknown>[]> {
  const items: Record<string, Record<string, unknown>[]> = { ...(base ?? {}) };
  for (const [collection, rows] of Object.entries(extra?.items ?? {})) {
    items[collection] = [...(items[collection] ?? []), ...rows];
  }
  return items;
}

/** Assemble composed preview page from seed + companion seeds (all block types). */
export function buildPageBuilderPreviewPage(): Record<string, unknown> {
  const core = loadModuleSeed("page-builder");
  const items = mergeSeedItems(
    mergeSeedItems(core?.items, loadPageBuilderCompanionSeed("blog")),
    loadPageBuilderCompanionSeed("contact-form"),
  );
  const blogPosts = loadModuleSeed("blog")?.items?.posts ?? [];
  const postsById = new Map(
    blogPosts.map((p) => [String(p.id), p] as const),
  );

  const page = (items.builder_pages ?? [])[0] ?? {
    id: "preview-builder",
    slug: "sample",
    title: "Sample: Composed page",
    status: "published",
  };

  const links = [...(items.builder_pages_blocks ?? [])].sort(
    (a, b) => Number(a.sort ?? 0) - Number(b.sort ?? 0),
  );

  const byId = (collection: string, id: string) =>
    (items[collection] ?? []).find((row) => String(row.id) === id) ?? null;

  const blocks = links.map((link) => {
    const collection = String(link.collection);
    const itemId = String(link.item);
    let item = { ...(byId(collection, itemId) ?? { id: itemId }) };

    if (collection === "block_faq") {
      item = {
        ...item,
        items: (items.block_faq_items ?? [])
          .filter((row) => String(row.faq) === itemId)
          .sort((a, b) => Number(a.sort ?? 0) - Number(b.sort ?? 0)),
      };
    }
    if (collection === "block_card_grid") {
      item = {
        ...item,
        cards: (items.block_card_grid_cards ?? [])
          .filter((row) => String(row.card_grid) === itemId)
          .sort((a, b) => Number(a.sort ?? 0) - Number(b.sort ?? 0)),
      };
    }
    if (collection === "block_carousel") {
      item = {
        ...item,
        slides: (items.block_carousel_slides ?? [])
          .filter((row) => String(row.carousel) === itemId)
          .sort((a, b) => Number(a.sort ?? 0) - Number(b.sort ?? 0)),
      };
    }
    if (collection === "block_featured_blog") {
      const junctions = (items.block_featured_blog_posts ?? []).filter(
        (row) => String(row.block_featured_blog_id) === itemId,
      );
      item = {
        ...item,
        // Preview only needs card fields — omit body to keep Sandpack payloads small.
        posts: junctions
          .map((row) => postsById.get(String(row.posts_id)))
          .filter(Boolean)
          .map((post) => {
            const p = post as Record<string, unknown>;
            return {
              id: p.id,
              title: p.title,
              slug: p.slug,
              excerpt: p.excerpt,
              featured_image: p.featured_image ?? null,
              status: p.status,
              published_at: p.published_at,
            };
          }),
      };
    }

    return { collection, item };
  });

  return {
    id: page.id,
    slug: page.slug,
    title: page.title,
    status: page.status ?? "published",
    blocks,
  };
}

export function buildPageBuilderMockSource(): string {
  const sample = buildPageBuilderPreviewPage();
  const json = JSON.stringify(sample);

  return `import { directusAssetUrl, directusFileId } from "@/lib/dkit/client";

export type PageBlock = {
  collection: string;
  item: Record<string, unknown>;
};

function sortBySort(rows) {
  if (!Array.isArray(rows)) return [];
  return [...rows].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
}

export function blockImageUrl(value) {
  const id = directusFileId(value);
  return id ? directusAssetUrl(id) : null;
}
export function faqItems(block) { return sortBySort(block?.items); }
export function cardGridCards(block) { return sortBySort(block?.cards); }
export function carouselSlides(block) { return sortBySort(block?.slides); }
export function featuredBlogPosts(raw) {
  return Array.isArray(raw) ? raw.filter((p) => p && p.title && p.slug) : [];
}
export async function resolveFeaturedBlogPosts(item) {
  if (item?.mode === "latest") {
    try {
      const peers = await import("@/lib/dkit/page-builder-peers");
      if (typeof peers.fetchLatestBlogPosts === "function") {
        return peers.fetchLatestBlogPosts({
          limit: item.limit ?? 3,
          category: item.category,
        });
      }
    } catch {}
  }
  return featuredBlogPosts(item?.posts);
}

const SAMPLE = ${json};

export function getPageBuilderPages() {
  return [SAMPLE];
}
export function getPageBuilderPageBySlug(slug: string) {
  return slug === SAMPLE.slug ? SAMPLE : null;
}
export function getPageBuilderPageById(id: string) {
  return id === SAMPLE.id ? SAMPLE : null;
}
`;
}

export function buildPageBuilderPeersMockSource(): string {
  const blogPosts = (loadModuleSeed("blog")?.items?.posts ?? []).map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    published_at: p.published_at,
    featured_image: p.featured_image ?? null,
    status: p.status,
  }));
  const postsJson = JSON.stringify(blogPosts);

  // Mirror installed peers: re-export the real contact-form UI block.
  return `const POSTS = ${postsJson};

export async function fetchLatestBlogPosts(options = {}) {
  const limit = options.limit ?? 3;
  return POSTS.filter((p) => p.status === "published").slice(0, limit);
}

export { ContactForm as PageBuilderContactForm } from "@/components/dkit/contact-form";
export const contactFormInstalled = true;
export const peers = { blog: true, contactForm: true };
`;
}

export function buildNavigationMockSource(): string {
  const seed = loadModuleSeed("navigation");
  const json = JSON.stringify(seed ?? { items: {} });

  return `const SEED = ${json} as const;

function parentId(item: any): string | null {
  if (!item.parent) return null;
  if (typeof item.parent === "string") return item.parent;
  return item.parent.id ?? null;
}

function sortItems(a: any, b: any) {
  return (a.sort ?? 0) - (b.sort ?? 0);
}

export function buildNavTree(items: any[]) {
  const byId = new Map<string, any>();
  for (const item of items) byId.set(item.id, { ...item, children: [] });
  const roots: any[] = [];
  for (const item of byId.values()) {
    const pid = parentId(item);
    if (pid && byId.has(pid)) byId.get(pid).children.push(item);
    else roots.push(item);
  }
  for (const node of byId.values()) node.children?.sort(sortItems);
  return roots.sort(sortItems);
}

export function isExternalHref(href: string) {
  return /^https?:\\/\\//i.test(href) || href.startsWith("//");
}

export function navLinkProps(item: { href: string; open_in_new_tab?: boolean | null }) {
  const external = isExternalHref(item.href) || Boolean(item.open_in_new_tab);
  return {
    href: item.href,
    ...(external ? { target: "_blank" as const, rel: "noopener noreferrer" } : {}),
  };
}

export function getNavMenus(options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let rows = [...(SEED.items?.nav_menus ?? [])];
  if (status !== null) rows = rows.filter((r: any) => r.status === status);
  return rows;
}

export function getNavMenuById(id: string) {
  return (SEED.items?.nav_menus ?? []).find((m: any) => m.id === id) ?? null;
}

export function getNavMenuByKey(key: string, options: { status?: string | null } = {}) {
  const status = options.status === null ? null : (options.status ?? "published");
  let menus = [...(SEED.items?.nav_menus ?? [])].filter((m: any) => m.key === key);
  if (status !== null) menus = menus.filter((m: any) => m.status === status);
  const menu = menus[0];
  if (!menu) return null;
  const all = [...(SEED.items?.nav_items ?? [])];
  let roots = all.filter((i: any) => i.menu === menu.id && !i.parent);
  if (status !== null) roots = roots.filter((i: any) => i.status === status);
  const items = [...roots];
  let frontier = roots.map((i: any) => i.id);
  while (frontier.length) {
    let kids = all.filter((i: any) => frontier.includes(parentId(i)));
    if (status !== null) kids = kids.filter((i: any) => i.status === status);
    if (!kids.length) break;
    items.push(...kids);
    frontier = kids.map((i: any) => i.id);
  }
  return { id: menu.id, key: menu.key, name: menu.name, items: buildNavTree(items) };
}

export function getNavItems(key: string, options: { status?: string | null; tree?: boolean } = {}) {
  const tree = getNavMenuByKey(key, { status: options.status });
  if (!tree) return [];
  if (options.tree === false) {
    const flat: any[] = [];
    const walk = (nodes: any[]) => {
      for (const n of nodes) {
        flat.push(n);
        if (n.children?.length) walk(n.children);
      }
    };
    walk(tree.items);
    return flat;
  }
  return tree.items;
}
`;
}

export function buildHelpersMockSource(): string {
  const file = path.join(registryRoot(), "shared", "helpers.ts");
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  return `export const DEFAULT_PAGE_SIZE = 12;
export type Pagination = { page: number; limit: number; total: number; hasMore: boolean };
export type Paginated<T> = { data: T[]; pagination: Pagination };
export function toPaginated(data, page, limit, total) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, limit);
  const safeTotal = Math.max(0, total);
  return {
    data,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: safeTotal,
      hasMore: safePage * safeLimit < safeTotal,
    },
  };
}
export function statusFilter(status, fallback = "published") {
  if (status === null) return undefined;
  return { status: { _eq: status ?? fallback } };
}
export function queryLimit(limit) {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}
export function aggregateCount() { return 0; }
`;
}

export function buildConfigMockSource(): string {
  return `export const collections = {
  projects: "projects",
  services: "services",
  testimonials: "testimonials",
  team_members: "team_members",
  locations: "locations",
  jobs: "jobs",
  job_applications: "job_applications",
  booking_requests: "booking_requests",
  faq_items: "faq_items",
  menus: "menus",
  menu_sections: "menu_sections",
  menu_items: "menu_items",
  menu_item_variants: "menu_item_variants",
  allergens: "allergens",
  dietary: "dietary",
  menu_items_allergens: "menu_items_allergens",
  menu_items_dietary: "menu_items_dietary",
  products: "products",
  product_categories: "product_categories",
  product_variants: "product_variants",
  cart_settings: "cart_settings",
  carts: "carts",
  cart_items: "cart_items",
  orders: "orders",
  order_items: "order_items",
  block_hero: "block_hero",
  block_richtext: "block_richtext",
  block_cta: "block_cta",
  block_faq: "block_faq",
  block_card_grid: "block_card_grid",
  block_carousel: "block_carousel",
  block_featured_blog: "block_featured_blog",
  block_contact: "block_contact",
} as const;

export function moduleBasePath(moduleId: string, fallback = "/") {
  if (moduleId === "blog") return "/blog";
  if (moduleId === "pages") return "/pages";
  if (moduleId === "projects") return "/projects";
  if (moduleId === "services") return "/services";
  if (moduleId === "team") return "/team";
  if (moduleId === "locations") return "/locations";
  if (moduleId === "careers") return "/careers";
  if (moduleId === "booking-form") return "/booking";
  if (moduleId === "faq") return "/faq";
  if (moduleId === "menu") return "/menu";
  if (moduleId === "testimonials") return "/testimonials";
  if (moduleId === "products") return "/products";
  if (moduleId === "cart") return "/cart";
  return fallback;
}

export function joinModulePath(basePath: string, ...parts: string[]) {
  const base = !basePath || basePath === "/" ? "" : basePath.replace(/\\/$/, "");
  const rest = parts.map((p) => p.replace(/^\\/+|\\/+$/g, "")).filter(Boolean).join("/");
  const joined = \`\${base}/\${rest}\`.replace(/\\/{2,}/g, "/");
  return joined.startsWith("/") ? joined : \`/\${joined}\`;
}
`;
}

export function buildPathsMockSource(): string {
  return `import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";

export function modulePath(moduleId: string, ...parts: string[]) {
  return joinModulePath(moduleBasePath(moduleId), ...parts);
}

export async function withLocalePrefix(pathname: string) {
  return !pathname || pathname === "/"
    ? "/"
    : pathname.startsWith("/")
      ? pathname
      : \`/\${pathname}\`;
}

export async function moduleHref(moduleId: string, ...parts: string[]) {
  return withLocalePrefix(modulePath(moduleId, ...parts));
}
`;
}
