/** Authoring shim — installed apps use generated lib/dkit/config.ts */
export const multilocale = true as const;
export const defaultLocale = "en-US" as const;
export const localeAdapter = "none" as const;

export const collections = {
  posts: "posts",
  authors: "authors",
  categories: "categories",
  posts_categories: "posts_categories",
  pages: "pages",
  form_submissions: "form_submissions",
  booking_requests: "booking_requests",
  faq_items: "faq_items",
  builder_pages: "builder_pages",
  block_hero: "block_hero",
  block_richtext: "block_richtext",
  block_cta: "block_cta",
  block_faq: "block_faq",
  block_faq_items: "block_faq_items",
  block_card_grid: "block_card_grid",
  block_card_grid_cards: "block_card_grid_cards",
  block_carousel: "block_carousel",
  block_carousel_slides: "block_carousel_slides",
  builder_pages_blocks: "builder_pages_blocks",
  site_settings: "site_settings",
  nav_menus: "nav_menus",
  nav_items: "nav_items",
  projects: "projects",
  services: "services",
  team_members: "team_members",
  testimonials: "testimonials",
  catalog: "catalog",
  products: "products",
  product_categories: "product_categories",
  product_variants: "product_variants",
  products_files: "products_files",
  cart_settings: "cart_settings",
  carts: "carts",
  cart_items: "cart_items",
  orders: "orders",
  order_items: "order_items",
} as const;

export const modules = {} as const;

export function moduleBasePath(_moduleId: string, fallback = "/"): string {
  return fallback;
}

export function joinModulePath(basePath: string, ...parts: string[]): string {
  const base = !basePath || basePath === "/" ? "" : basePath.replace(/\/$/, "");
  const rest = parts
    .map((p) => p.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .join("/");
  const joined = `${base}/${rest}`.replace(/\/{2,}/g, "/");
  return joined.startsWith("/") ? joined : `/${joined}`;
}
