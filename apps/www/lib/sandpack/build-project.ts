import fs from "node:fs";
import path from "node:path";
import { itemSourceRoot, registryRoot } from "@/lib/registry";
import type { PreviewFramework, PreviewUiKit } from "@/lib/preview-prefs";
import { SANDPACK_THEME_CSS } from "@/lib/sandpack/theme-css";
import {
  buildSandpackTailwindThemeStyle,
  withSandpackIndexTheme,
} from "@/lib/sandpack/themes";
import type {
  BlockSandpackProject,
  KitVariantFiles,
  SandpackFiles,
} from "@/lib/sandpack/types";
import {
  buildBlogMockSource,
  buildBookingMockSource,
  buildClientMockSource,
  buildConfigMockSource,
  buildContactMockSource,
  buildFaqMockSource,
  buildMenuMockSource,
  buildHelpersMockSource,
  buildNavigationMockSource,
  buildPageBuilderMockSource,
  buildPageBuilderPeersMockSource,
  buildPagesMockSource,
  buildPathsMockSource,
  buildProjectsMockSource,
  buildSeedAssetMap,
  buildServicesMockSource,
  buildSettingsMockSource,
  buildTeamMockSource,
  buildTestimonialsMockSource,
  buildLocationsMockSource,
  buildCareersMockSource,
  buildProductsMockSource,
  buildCartMockSource,
  buildCartCheckoutMockSource,
  buildProductsCartPeersMockSource,
} from "@/lib/sandpack/mocks";
import { NEXT_NAVIGATION_SHIM } from "@/lib/sandpack/next-navigation-shim";
import { rewriteAsChildToRender } from "@/lib/sandpack/rewrite-aschild-to-render";
import { rewriteAtImports } from "@/lib/sandpack/rewrite-at-imports";
import { sandpackUiKitFiles } from "@/lib/sandpack/ui-kit-files";

/** Match CLI install shortening: `product-browse-controls-client` → `browse-controls-client`. */
function rewriteShortenedRelativeImports(
  source: string,
  blockId: string,
  short: string,
  fileNames: string[],
): string {
  let out = source;
  for (const name of fileNames) {
    const stem = name.replace(/\.(tsx|ts|jsx|js)$/i, "");
    const shortStem = stem.startsWith(`${blockId}-`)
      ? `${short}${stem.slice(blockId.length)}`
      : stem === blockId
        ? short
        : stem;
    if (stem === shortStem) continue;
    const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(
      new RegExp(`(["'])(\\.\\.?\\/)${escaped}\\1`, "g"),
      `$1$2${shortStem}$1`,
    );
  }
  return out;
}

function rewriteNextNavigationImport(source: string, filePath: string): string {
  if (!source.includes("next/navigation")) return source;
  const fromDir = path.posix.dirname(
    filePath.startsWith("/") ? filePath : `/${filePath}`,
  );
  let rel = path.posix.relative(fromDir, "/lib/next-navigation");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return source.replace(
    /from\s+["']next\/navigation["']/g,
    `from "${rel}"`,
  );
}

/** shadcnComponents from block module.json + any `@/components/ui/*` imports in sources. */
function resolveBlockShadcnComponents(
  blockId: string,
  sources: string[],
): string[] {
  const ids = new Set<string>();
  const blockDir = itemSourceRoot("blocks", blockId);
  const manifestPath = blockDir
    ? path.join(blockDir, "module.json")
    : path.join(registryRoot(), "blocks", blockId, "module.json");
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
        shadcnComponents?: string[];
      };
      for (const id of manifest.shadcnComponents ?? []) ids.add(id);
    } catch {
      /* ignore bad manifest */
    }
  }
  const importRe = /@\/components\/ui\/([a-z0-9-]+)/g;
  for (const source of sources) {
    for (const match of source.matchAll(importRe)) {
      if (match[1]) ids.add(match[1]);
    }
  }
  return [...ids];
}

export type {
  BlockSandpackProject,
  KitVariantFiles,
  SandpackFiles,
} from "@/lib/sandpack/types";
export { resolveProjectUiKit } from "@/lib/sandpack/types";

const BLOCK_META: Record<
  string,
  {
    module:
      | "blog"
      | "pages"
      | "contact-form"
      | "page-builder"
      | "settings"
      | "navigation"
      | "projects"
      | "services"
      | "testimonials"
      | "team"
      | "locations"
      | "careers"
      | "booking-form"
      | "faq"
      | "menu"
      | "products"
      | "cart";
    uiKits: PreviewUiKit[];
    nextFile?: string;
    nuxtFile?: string;
    exportName?: string;
    props?: Record<string, string>;
  }
> = {
  "blog-list": {
    module: "blog",
    uiKits: ["shadcn", "minimal"],
    nextFile: "blog-list.tsx",
    nuxtFile: "BlogList.vue",
    exportName: "BlogList",
  },
  "blog-list-cards": {
    module: "blog",
    uiKits: ["shadcn", "minimal"],
    nextFile: "blog-list-cards.tsx",
    nuxtFile: "BlogListCards.vue",
    exportName: "BlogListCards",
  },
  "blog-infinite-list": {
    module: "blog",
    uiKits: ["shadcn", "minimal"],
    nextFile: "blog-infinite-list.tsx",
    exportName: "BlogInfiniteList",
  },
  "blog-infinite-list-cards": {
    module: "blog",
    uiKits: ["shadcn", "minimal"],
    nextFile: "blog-infinite-list-cards.tsx",
    exportName: "BlogInfiniteListCards",
  },
  "blog-detail": {
    module: "blog",
    uiKits: ["shadcn", "minimal"],
    nextFile: "blog-detail.tsx",
    nuxtFile: "BlogDetail.vue",
    exportName: "BlogDetail",
    props: { slug: '"sample-getting-started"' },
  },
  "page-detail": {
    module: "pages",
    uiKits: ["shadcn", "minimal"],
    nextFile: "page-detail.tsx",
    nuxtFile: "PageDetail.vue",
    exportName: "PageDetail",
    props: { slug: '"about"' },
  },
  "contact-form-ui": {
    module: "contact-form",
    uiKits: ["shadcn", "minimal"],
    nextFile: "contact-form.tsx",
    nuxtFile: "ContactForm.vue",
    exportName: "ContactForm",
  },
  "page-renderer": {
    module: "page-builder",
    uiKits: ["shadcn", "minimal"],
    nextFile: "page-renderer.tsx",
    nuxtFile: "PageRenderer.vue",
    exportName: "PageRenderer",
    props: { slug: '"sample"' },
  },
  "site-logo": {
    module: "settings",
    uiKits: ["shadcn", "minimal"],
    nextFile: "site-logo.tsx",
    exportName: "SiteLogo",
    props: { homeHref: '"/"' },
  },
  "site-brand": {
    module: "settings",
    uiKits: ["shadcn", "minimal"],
    nextFile: "site-brand.tsx",
    exportName: "SiteBrand",
  },
  "social-links": {
    module: "settings",
    uiKits: ["shadcn", "minimal"],
    nextFile: "social-links.tsx",
    exportName: "SocialLinks",
  },
  "maintenance-gate": {
    module: "settings",
    uiKits: ["shadcn", "minimal"],
    nextFile: "maintenance-gate.tsx",
    exportName: "MaintenanceGate",
    props: { active: "true" },
  },
  "nav-header": {
    module: "navigation",
    uiKits: ["shadcn", "minimal"],
    nextFile: "nav-header.tsx",
    exportName: "NavHeader",
  },
  "nav-footer": {
    module: "navigation",
    uiKits: ["shadcn", "minimal"],
    nextFile: "nav-footer.tsx",
    exportName: "NavFooter",
  },
  "project-list": {
    module: "projects",
    uiKits: ["shadcn", "minimal"],
    nextFile: "project-list.tsx",
    exportName: "ProjectList",
  },
  "project-list-cards": {
    module: "projects",
    uiKits: ["shadcn", "minimal"],
    nextFile: "project-list-cards.tsx",
    exportName: "ProjectListCards",
  },
  "project-infinite-list": {
    module: "projects",
    uiKits: ["shadcn", "minimal"],
    nextFile: "project-infinite-list.tsx",
    exportName: "ProjectInfiniteList",
  },
  "project-infinite-list-cards": {
    module: "projects",
    uiKits: ["shadcn", "minimal"],
    nextFile: "project-infinite-list-cards.tsx",
    exportName: "ProjectInfiniteListCards",
  },
  "projects-carousel": {
    module: "projects",
    uiKits: ["shadcn", "minimal"],
    nextFile: "projects-carousel.tsx",
    exportName: "ProjectsCarousel",
  },
  "project-detail": {
    module: "projects",
    uiKits: ["shadcn", "minimal"],
    nextFile: "project-detail.tsx",
    exportName: "ProjectDetail",
    props: { slug: '"sample-brand-identity-redesign"' },
  },
  "service-list": {
    module: "services",
    uiKits: ["shadcn", "minimal"],
    nextFile: "service-list.tsx",
    exportName: "ServiceList",
  },
  "service-list-cards": {
    module: "services",
    uiKits: ["shadcn", "minimal"],
    nextFile: "service-list-cards.tsx",
    exportName: "ServiceListCards",
  },
  "service-infinite-list": {
    module: "services",
    uiKits: ["shadcn", "minimal"],
    nextFile: "service-infinite-list.tsx",
    exportName: "ServiceInfiniteList",
  },
  "service-infinite-list-cards": {
    module: "services",
    uiKits: ["shadcn", "minimal"],
    nextFile: "service-infinite-list-cards.tsx",
    exportName: "ServiceInfiniteListCards",
  },
  "service-detail": {
    module: "services",
    uiKits: ["shadcn", "minimal"],
    nextFile: "service-detail.tsx",
    exportName: "ServiceDetail",
    props: { slug: '"sample-strategy-consulting"' },
  },
  "product-list": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-list.tsx",
    exportName: "ProductList",
  },
  "product-list-cards": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-list-cards.tsx",
    exportName: "ProductListCards",
  },
  "product-infinite-list": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-infinite-list.tsx",
    exportName: "ProductInfiniteList",
  },
  "product-infinite-list-cards": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-infinite-list-cards.tsx",
    exportName: "ProductInfiniteListCards",
  },
  "product-paged-list": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-paged-list.tsx",
    exportName: "ProductPagedList",
  },
  "product-paged-list-cards": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-paged-list-cards.tsx",
    exportName: "ProductPagedListCards",
  },
  "product-detail": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-detail.tsx",
    exportName: "ProductDetail",
    props: { slug: '"sample-wireless-headphones"' },
  },
  "product-browse-controls": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-browse-controls.tsx",
    exportName: "ProductBrowseControls",
  },
  "product-categories-rail": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-categories-rail.tsx",
    exportName: "ProductCategoriesRail",
  },
  "product-carousel-category": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-carousel-category.tsx",
    exportName: "ProductCarouselCategory",
    props: { slug: '"sample-wireless-headphones"' },
  },
  "product-carousel-recommended": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-carousel-recommended.tsx",
    exportName: "ProductCarouselRecommended",
  },
  "product-carousel-viewed": {
    module: "products",
    uiKits: ["shadcn", "minimal"],
    nextFile: "product-carousel-viewed.tsx",
    exportName: "ProductCarouselViewed",
  },
  "cart-page": {
    module: "cart",
    uiKits: ["shadcn", "minimal"],
    nextFile: "cart-page.tsx",
    exportName: "CartPage",
  },
  "cart-drawer": {
    module: "cart",
    uiKits: ["shadcn", "minimal"],
    nextFile: "cart-drawer.tsx",
    exportName: "CartDrawer",
  },
  "cart-add-button": {
    module: "cart",
    uiKits: ["shadcn", "minimal"],
    nextFile: "cart-add-button.tsx",
    exportName: "CartAddButton",
    props: {
      productId: '"a10d0000-0000-4000-8000-000000000001"',
      variants: '[{ id: "b1000000-0000-4000-8000-000000000001", label: "Black" }, { id: "b1000000-0000-4000-8000-000000000002", label: "Silver" }]',
    },
  },
  "cart-sidebar-rail": {
    module: "cart",
    uiKits: ["shadcn", "minimal"],
    nextFile: "cart-sidebar-rail.tsx",
    exportName: "CartSidebarRail",
  },
  "testimonials-list": {
    module: "testimonials",
    uiKits: ["shadcn", "minimal"],
    nextFile: "testimonials-list.tsx",
    exportName: "TestimonialsList",
  },
  "testimonials-list-cards": {
    module: "testimonials",
    uiKits: ["shadcn", "minimal"],
    nextFile: "testimonials-list-cards.tsx",
    exportName: "TestimonialsListCards",
  },
  "testimonials-carousel": {
    module: "testimonials",
    uiKits: ["shadcn", "minimal"],
    nextFile: "testimonials-carousel.tsx",
    exportName: "TestimonialsCarousel",
  },
  "team-list": {
    module: "team",
    uiKits: ["shadcn", "minimal"],
    nextFile: "team-list.tsx",
    exportName: "TeamList",
  },
  "team-list-cards": {
    module: "team",
    uiKits: ["shadcn", "minimal"],
    nextFile: "team-list-cards.tsx",
    exportName: "TeamListCards",
  },
  "team-detail": {
    module: "team",
    uiKits: ["shadcn", "minimal"],
    nextFile: "team-detail.tsx",
    exportName: "TeamDetail",
    props: { slug: '"taylor-kim"' },
  },
  "location-list": {
    module: "locations",
    uiKits: ["shadcn", "minimal"],
    nextFile: "location-list.tsx",
    exportName: "LocationList",
  },
  "location-list-cards": {
    module: "locations",
    uiKits: ["shadcn", "minimal"],
    nextFile: "location-list-cards.tsx",
    exportName: "LocationListCards",
  },
  "location-detail": {
    module: "locations",
    uiKits: ["shadcn", "minimal"],
    nextFile: "location-detail.tsx",
    exportName: "LocationDetail",
    props: { slug: '"amsterdam-hq"' },
  },
  "job-list": {
    module: "careers",
    uiKits: ["shadcn", "minimal"],
    nextFile: "job-list.tsx",
    exportName: "JobList",
  },
  "job-list-cards": {
    module: "careers",
    uiKits: ["shadcn", "minimal"],
    nextFile: "job-list-cards.tsx",
    exportName: "JobListCards",
  },
  "job-detail": {
    module: "careers",
    uiKits: ["shadcn", "minimal"],
    nextFile: "job-detail.tsx",
    exportName: "JobDetail",
    props: { slug: '"sample-senior-full-stack-developer"' },
  },
  "careers-apply-form": {
    module: "careers",
    uiKits: ["shadcn", "minimal"],
    nextFile: "careers-apply-form.tsx",
    exportName: "CareersApplyForm",
    props: { jobId: '"e1e1e1e1-e1e1-4e1e-8e1e-e1e1e1e1e1e1"' },
  },
  "booking-form-ui": {
    module: "booking-form",
    uiKits: ["shadcn", "minimal"],
    nextFile: "booking-form.tsx",
    exportName: "BookingForm",
  },
  "faq-list": {
    module: "faq",
    uiKits: ["shadcn", "minimal"],
    nextFile: "faq-list.tsx",
    exportName: "FaqList",
  },
  "menu-page": {
    module: "menu",
    uiKits: ["shadcn", "minimal"],
    nextFile: "menu-page.tsx",
    exportName: "MenuPage",
    props: { slug: '"dinner"' },
  },
  "menu-tabs": {
    module: "menu",
    uiKits: ["shadcn", "minimal"],
    nextFile: "menu-tabs.tsx",
    exportName: "MenuTabs",
  },
  "menu-accordion": {
    module: "menu",
    uiKits: ["shadcn", "minimal"],
    nextFile: "menu-accordion.tsx",
    exportName: "MenuAccordion",
    props: { slug: '"dinner"' },
  },
  "menu-index": {
    module: "menu",
    uiKits: ["shadcn", "minimal"],
    nextFile: "menu-index.tsx",
    exportName: "MenuIndex",
  },
  "menu-section": {
    module: "menu",
    uiKits: ["shadcn", "minimal"],
    nextFile: "menu-section.tsx",
    exportName: "MenuSectionBlock",
    props: { section: '"mains"', menu: '"dinner"' },
  },
  "menu-featured": {
    module: "menu",
    uiKits: ["shadcn", "minimal"],
    nextFile: "menu-featured.tsx",
    exportName: "MenuFeatured",
  },
  "menu-item-detail": {
    module: "menu",
    uiKits: ["shadcn", "minimal"],
    nextFile: "menu-item-detail.tsx",
    exportName: "MenuItemDetail",
    props: { slug: '"grilled-fish"' },
  },
};

function readUiFile(
  blockId: string,
  kit: PreviewUiKit,
  framework: "next" | "nuxt",
  fileName: string,
): string | null {
  const blockDir = itemSourceRoot("blocks", blockId);
  if (!blockDir) return null;
  const abs = path.join(blockDir, "ui", kit, framework, fileName);
  if (!fs.existsSync(abs)) return null;
  return fs.readFileSync(abs, "utf8");
}

function rewriteImports(
  source: string,
  filePath: string,
  opts: { baseUi?: boolean } = {},
): string {
  // Preview is a CRA SPA (classic Sandpack) — strip Next RSC directives.
  let src = source
    .replace(/^["']use client["'];?\s*/m, "")
    .replace(/^["']use server["'];?\s*/m, "");
  // Sandpack shadcn kit is base-nova — match CLI adaptShadcnBlockSource.
  if (opts.baseUi) src = rewriteAsChildToRender(src);
  src = rewriteNextNavigationImport(src, filePath);
  return rewriteAtImports(src, filePath);
}

function mapLibFiles(files: SandpackFiles): SandpackFiles {
  const out: SandpackFiles = {};
  for (const [key, source] of Object.entries(files)) {
    out[key] = rewriteAtImports(source, key);
  }
  return out;
}

function sharedLibFiles(
  moduleId: string,
  prefix: "/lib" | "/src/lib",
  opts: { assetOrigin?: string } = {},
): SandpackFiles {
  const assetOpts = { origin: opts.assetOrigin };
  const files: SandpackFiles = {
    [`${prefix}/dkit/client.ts`]: buildClientMockSource(
      buildSeedAssetMap(moduleId, assetOpts),
    ),
    [`${prefix}/dkit/config.ts`]: buildConfigMockSource(),
    [`${prefix}/dkit/helpers.ts`]: buildHelpersMockSource(),
    [`${prefix}/dkit/paths.ts`]: buildPathsMockSource(),
  };
  if (moduleId === "blog") {
    files[`${prefix}/dkit/blog.ts`] = buildBlogMockSource();
  }
  if (moduleId === "pages") {
    files[`${prefix}/dkit/pages.ts`] = buildPagesMockSource();
  }
  if (moduleId === "contact-form") {
    files[`${prefix}/dkit/contact-form.ts`] = buildContactMockSource();
  }
  if (moduleId === "page-builder") {
    // Include blog seed assets so featured-blog post images resolve in preview.
    files[`${prefix}/dkit/client.ts`] = buildClientMockSource({
      ...buildSeedAssetMap("page-builder", assetOpts),
      ...buildSeedAssetMap("blog", assetOpts),
    });
    files[`${prefix}/dkit/page-builder.ts`] = buildPageBuilderMockSource();
    files[`${prefix}/dkit/page-builder-peers.ts`] =
      buildPageBuilderPeersMockSource();
    // Soft peer: contact block re-exports the real contact-form UI.
    files[`${prefix}/dkit/contact-form.ts`] = buildContactMockSource();
  }
  if (moduleId === "settings") {
    files[`${prefix}/dkit/settings.ts`] = buildSettingsMockSource();
  }
  if (moduleId === "navigation") {
    files[`${prefix}/dkit/navigation.ts`] = buildNavigationMockSource();
  }
  if (moduleId === "projects") {
    files[`${prefix}/dkit/projects.ts`] = buildProjectsMockSource();
  }
  if (moduleId === "services") {
    files[`${prefix}/dkit/services.ts`] = buildServicesMockSource();
  }
  if (moduleId === "testimonials") {
    files[`${prefix}/dkit/testimonials.ts`] = buildTestimonialsMockSource();
  }
  if (moduleId === "team") {
    files[`${prefix}/dkit/team.ts`] = buildTeamMockSource();
  }
  if (moduleId === "locations") {
    files[`${prefix}/dkit/locations.ts`] = buildLocationsMockSource();
  }
  if (moduleId === "careers") {
    files[`${prefix}/dkit/careers.ts`] = buildCareersMockSource();
  }
  if (moduleId === "booking-form") {
    files[`${prefix}/dkit/booking-form.ts`] = buildBookingMockSource();
  }
  if (moduleId === "faq") {
    files[`${prefix}/dkit/faq.ts`] = buildFaqMockSource();
  }
  if (moduleId === "menu") {
    files[`${prefix}/dkit/menu.ts`] = buildMenuMockSource();
  }
  if (moduleId === "products") {
    files[`${prefix}/dkit/products.ts`] = buildProductsMockSource();
    files[`${prefix}/dkit/products-cart-peers.tsx`] =
      buildProductsCartPeersMockSource(false);
  }
  if (moduleId === "cart") {
    files[`${prefix}/dkit/products.ts`] = buildProductsMockSource();
    files[`${prefix}/dkit/cart.ts`] = buildCartMockSource();
    const cartTypes = path.join(
      itemSourceRoot("modules", "cart") ?? "",
      "types.ts",
    );
    if (!fs.existsSync(cartTypes)) {
      throw new Error("cart types.ts missing from premium registry");
    }
    files[`${prefix}/dkit/cart.types.ts`] = fs.readFileSync(cartTypes, "utf8");
    files[`${prefix}/dkit/cart-checkout.ts`] = buildCartCheckoutMockSource();
    files[`${prefix}/dkit/products-cart-peers.tsx`] =
      buildProductsCartPeersMockSource(true);
  }
  return files;
}

/**
 * Sandpack is a Vite SPA — not Nuxt. Top-level `await useAsyncData` needs
 * Suspense and can leave the preview hanging (and confuse Next's error overlay).
 * Preview mocks are sync, so drop `await` and use a sync shim.
 */
function prepareVueBlockForSandpack(vueSource: string): string {
  let src = vueSource.replace(/\bawait\s+useAsyncData\b/g, "useAsyncData");
  const injections: string[] = [];

  if (src.includes("useAsyncData") && !src.includes("nuxt-shims")) {
    injections.push("import { useAsyncData } from '@/nuxt-shims'");
  }

  const vueImports: string[] = [];
  if (/\bref\b/.test(src) && !/import\s*{[^}]*\bref\b/.test(src)) {
    vueImports.push("ref");
  }
  if (/\bcomputed\b/.test(src) && !/import\s*{[^}]*\bcomputed\b/.test(src)) {
    vueImports.push("computed");
  }
  if (vueImports.length) {
    injections.push(`import { ${vueImports.join(", ")} } from 'vue'`);
  }

  if (!injections.length) return src;
  return src.replace(/(<script setup[^>]*>)/, `$1\n${injections.join("\n")}\n`);
}

function buildNextProject(
  blockId: string,
  kit: PreviewUiKit,
  meta: (typeof BLOCK_META)[string],
  opts: { assetOrigin?: string } = {},
): SandpackFiles | null {
  if (!meta.nextFile || !meta.exportName) return null;
  const raw = readUiFile(blockId, kit, "next", meta.nextFile);
  if (!raw) return null;

  const baseUi = kit === "shadcn";
  const component = rewriteImports(raw, "/components/Block.tsx", { baseUi });
  const propEntries = meta.props ? Object.entries(meta.props) : [];
  const propsJsx = propEntries.map(([k, v]) => `${k}={${v}}`).join(" ");
  const propsObj = propEntries.map(([k, v]) => `${k}: ${v}`).join(", ");
  const isClientOnly =
    blockId === "contact-form-ui" ||
    blockId === "booking-form-ui" ||
    blockId === "careers-apply-form" ||
    blockId === "cart-add-button";

  const isMinimal = kit === "minimal";
  const padClass = isMinimal ? "dkit-preview-pad" : "px-6 py-12";

  const invokeProps =
    blockId === "maintenance-gate"
      ? `{ ${propsObj ? `${propsObj}, ` : ""}children: <p style={{ opacity: 0.5 }}>App content stays hidden while maintenance is on.</p> }`
      : propsObj
        ? `{ ${propsObj} }`
        : `{}`;

  /** Sticky topbar shell so absolute mobile panel anchors like a real layout. */
  const navHeaderShell = blockId === "nav-header";
  /** Rail is `hidden lg:flex` + fixed — force visible in the narrow Sandpack iframe. */
  const cartRailShell = blockId === "cart-sidebar-rail";

  const appAsync = navHeaderShell
    ? `import { useEffect, useState, type ReactNode } from "react";
import { ${meta.exportName} } from "./components/Block";
import "./styles.css";

export default function App() {
  const [ui, setUi] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void Promise.resolve(${meta.exportName}(${invokeProps} as any))
      .then(setUi)
      .catch((err) => {
        setError(err instanceof Error ? err.message : String(err));
      });
  }, []);
  return (
    <div className="min-h-[28rem]">
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="shrink-0 text-sm font-semibold tracking-tight">Brand</span>
          <div className="min-w-0 flex-1">
            {error ? (
              <pre style={{ color: "#b91c1c", whiteSpace: "pre-wrap" }}>{error}</pre>
            ) : (
              ui
            )}
          </div>
        </div>
      </header>
      <main className="px-4 py-8 text-sm text-muted-foreground sm:px-6">
        Page content sits under the topbar. Resize the preview narrower to use the hamburger.
      </main>
    </div>
  );
}
`
    : cartRailShell
      ? `import { useEffect, useState, type ReactNode } from "react";
import { ${meta.exportName} } from "./components/Block";
import "./styles.css";

export default function App() {
  const [ui, setUi] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void Promise.resolve(${meta.exportName}(${invokeProps} as any))
      .then(setUi)
      .catch((err) => {
        setError(err instanceof Error ? err.message : String(err));
      });
  }, []);
  if (error) {
    return (
      <pre style={{ padding: 16, color: "#b91c1c", whiteSpace: "pre-wrap" }}>
        {error}
      </pre>
    );
  }
  return (
    <div className="flex min-h-[28rem]">
      <style>{\`
        aside[aria-label="Cart summary"] {
          display: flex !important;
          position: relative !important;
          inset: auto !important;
          height: 28rem;
        }
      \`}</style>
      <main className="flex-1 px-4 py-6 text-sm text-muted-foreground">
        Page content — in a real layout the rail is fixed on the right from lg up.
      </main>
      {ui ?? <p style={{ color: "#111", opacity: 0.55 }}>Loading…</p>}
    </div>
  );
}
`
    : `import { useEffect, useState, type ReactNode } from "react";
import { ${meta.exportName} } from "./components/Block";
import "./styles.css";

export default function App() {
  const [ui, setUi] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void Promise.resolve(${meta.exportName}(${invokeProps} as any))
      .then(setUi)
      .catch((err) => {
        setError(err instanceof Error ? err.message : String(err));
      });
  }, []);
  if (error) {
    return (
      <pre style={{ padding: 16, color: "#b91c1c", whiteSpace: "pre-wrap" }}>
        {error}
      </pre>
    );
  }
  return (
    <div className="${padClass}">
      {ui ?? <p style={{ color: "#111", opacity: 0.55 }}>Loading…</p>}
    </div>
  );
}
`;

  const appClient = `import { ${meta.exportName} } from "./components/Block";
import "./styles.css";

export default function App() {
  return (
    <div className="${padClass}">
      <${meta.exportName} ${propsJsx} />
    </div>
  );
}
`;

  /** Classic Sandpack (`react-ts` / CRA) — not Vite/Nodebox (BroadcastChannel flakes). */
  const indexHtml = isMinimal
    ? `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${blockId}</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`
    : withSandpackIndexTheme(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
    <title>${blockId}</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`);

  /** Sibling files in the same ui dir (e.g. nav-header-client.tsx). */
  const siblingFiles: SandpackFiles = {};
  const siblingSources: string[] = [raw];
  const blockDir = itemSourceRoot("blocks", blockId);
  const uiDir = blockDir
    ? path.join(blockDir, "ui", kit, "next")
    : path.join(registryRoot(), "blocks", blockId, "ui", kit, "next");
  if (fs.existsSync(uiDir)) {
    for (const name of fs.readdirSync(uiDir)) {
      if (name === meta.nextFile) continue;
      if (!/\.(tsx?|jsx?)$/.test(name)) continue;
      const abs = path.join(uiDir, name);
      if (!fs.statSync(abs).isFile()) continue;
      const source = fs.readFileSync(abs, "utf8");
      siblingSources.push(source);
      const dest = `/components/${name}`;
      siblingFiles[dest] = rewriteImports(source, dest, { baseUi });
    }
  }

  /** Shared InfiniteList shell used by *-infinite-list blocks. */
  const needsInfiniteList = [raw, ...siblingSources].some((s) =>
    /@\/components\/dkit\/infinite-list/.test(s),
  );
  if (needsInfiniteList) {
    const infinitePath = path.join(registryRoot(), "shared", "infinite-list.tsx");
    if (fs.existsSync(infinitePath)) {
      const source = fs.readFileSync(infinitePath, "utf8");
      const dest = "/components/dkit/infinite-list.tsx";
      siblingSources.push(source);
      siblingFiles[dest] = rewriteImports(source, dest, { baseUi });
    }
  }

  /** page-builder soft peer — same ContactForm block as `dkit add contact-form`. */
  if (meta.module === "page-builder") {
    const contactRaw = readUiFile("contact-form-ui", kit, "next", "contact-form.tsx");
    if (contactRaw) {
      const dest = "/components/dkit/contact-form.tsx";
      siblingSources.push(contactRaw);
      siblingFiles[dest] = rewriteImports(contactRaw, dest, { baseUi });
    }
  }

  /** job-detail composes the separate careers apply form block. */
  if (blockId === "job-detail") {
    const applyRaw = readUiFile(
      "careers-apply-form",
      kit,
      "next",
      "careers-apply-form.tsx",
    );
    if (applyRaw) {
      const dest = "/components/dkit/careers/apply-form.tsx";
      siblingSources.push(applyRaw);
      siblingFiles[dest] = rewriteImports(applyRaw, dest, { baseUi });
    }
  }

  /**
   * Product list/detail compose browse-controls + card/row + carousel embeds.
   * Cart page pulls recommended/viewed carousels the same way.
   * Multi-pass: carousel clients import `card` only after the carousel embed is
   * loaded, so a single scan misses transitive UI blocks.
   */
  if (meta.module === "products" || meta.module === "cart") {
    const productEmbeds: Array<{ id: string; short: string }> = [
      { id: "product-card", short: "card" },
      { id: "product-row", short: "row" },
      { id: "product-browse-controls", short: "browse-controls" },
      { id: "product-carousel-category", short: "carousel-category" },
      { id: "product-carousel-recommended", short: "carousel-recommended" },
      { id: "product-carousel-viewed", short: "carousel-viewed" },
    ];
    const included = new Set<string>();
    let grew = true;
    while (grew) {
      grew = false;
      const joined = [raw, ...siblingSources].join("\n");
      for (const embed of productEmbeds) {
        if (included.has(embed.id)) continue;
        const hit =
          joined.includes(`@/components/dkit/products/${embed.short}`) ||
          // After @/ rewrite inside an embed folder: `from "./card"`
          new RegExp(
            String.raw`from\s+["']\./${embed.short}["']`,
          ).test(joined);
        if (!hit) continue;

        const embedDir = path.join(
          registryRoot(),
          "blocks",
          embed.id,
          "ui",
          kit,
          "next",
        );
        if (!fs.existsSync(embedDir)) continue;
        const embedNames = fs
          .readdirSync(embedDir)
          .filter((name) => /\.(tsx?|jsx?)$/.test(name));
        included.add(embed.id);
        grew = true;
        for (const name of embedNames) {
          const abs = path.join(embedDir, name);
          if (!fs.statSync(abs).isFile()) continue;
          let source = fs.readFileSync(abs, "utf8");
          source = rewriteShortenedRelativeImports(
            source,
            embed.id,
            embed.short,
            embedNames,
          );
          siblingSources.push(source);
          const stem = name.replace(/\.(tsx|ts|jsx|js)$/, "");
          const shortStem = stem.startsWith(`${embed.id}-`)
            ? `${embed.short}${stem.slice(embed.id.length)}`
            : stem === embed.id
              ? embed.short
              : stem;
          const ext = path.extname(name);
          const dest = `/components/dkit/products/${shortStem}${ext}`;
          siblingFiles[dest] = rewriteImports(source, dest, { baseUi });
        }
      }
    }
  }

  /** CRA Sandpack has no Next runtime — shim when sources import `next/navigation`. */
  const needsNextNavShim = [raw, ...siblingSources].some((s) =>
    /next\/navigation/.test(s),
  );

  const shadcnComponents =
    kit === "shadcn"
      ? resolveBlockShadcnComponents(blockId, siblingSources)
      : [];

  /**
   * CRA Sandpack often ignores custom `<head>` from `/public/index.html`.
   * Inject `@theme` from the entry so @tailwindcss/browser registers
   * bg-muted / border-border / text-muted-foreground etc.
   */
  const indexTsx = isMinimal
    ? `import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App";

const root = createRoot(document.getElementById("root")!);
root.render(
  <StrictMode>
    <App />
  </StrictMode>
);
`
    : `import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App";

const DKIT_TW_THEME = ${JSON.stringify(buildSandpackTailwindThemeStyle())};

/** CRA Sandpack ignores custom HTML head — inject @theme before the Play CDN boots. */
(function injectDkitTwTheme() {
  if (document.getElementById("dkit-tw-theme")) return;
  const el = document.createElement("style");
  el.id = "dkit-tw-theme";
  el.setAttribute("type", "text/tailwindcss");
  el.textContent = DKIT_TW_THEME;
  document.head.appendChild(el);
})();

let mounted = false;
function mount() {
  if (mounted) return;
  mounted = true;
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

function ensureTwBrowserThenMount() {
  const src = "https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4";
  const existing = document.querySelector(
    \`script[src="\${src}"]\`,
  ) as HTMLScriptElement | null;

  if (existing) {
    // May have loaded before @theme existed — reload so tokens register.
    existing.remove();
  }

  const s = document.createElement("script");
  s.src = src;
  s.dataset.dkitTw = "1";
  s.onload = () => mount();
  s.onerror = () => mount();
  document.head.appendChild(s);
}

ensureTwBrowserThenMount();
`;

  return {
    ...mapLibFiles(sharedLibFiles(meta.module, "/lib", opts)),
    ...(needsNextNavShim
      ? { "/lib/next-navigation.ts": NEXT_NAVIGATION_SHIM }
      : {}),
    ...sandpackUiKitFiles(kit, "next", shadcnComponents),
    ...siblingFiles,
    "/components/Block.tsx": component,
    "/App.tsx": isClientOnly ? appClient : appAsync,
    "/index.tsx": indexTsx,
    "/styles.css": isMinimal
      ? `/* swapped at preview time for browser-default chrome */`
      : SANDPACK_THEME_CSS,
    "/public/index.html": indexHtml,
  };
}

function buildNuxtProject(
  blockId: string,
  kit: PreviewUiKit,
  meta: (typeof BLOCK_META)[string],
  opts: { assetOrigin?: string } = {},
): SandpackFiles | null {
  if (!meta.nuxtFile) return null;
  const raw = readUiFile(blockId, kit, "nuxt", meta.nuxtFile);
  if (!raw) return null;

  const component = prepareVueBlockForSandpack(
    rewriteImports(raw, "/src/components/Block.vue"),
  );
  const propsLine = meta.props
    ? Object.entries(meta.props)
        .map(([k, v]) => `${k}=${v}`)
        .join(" ")
    : "";

  const isMinimal = kit === "minimal";

  const indexHtml = isMinimal
    ? `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${blockId}</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`
    : withSandpackIndexTheme(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
    <title>${blockId}</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`);

  const shadcnComponents =
    kit === "shadcn" ? resolveBlockShadcnComponents(blockId, [raw]) : [];

  return {
    ...mapLibFiles(sharedLibFiles(meta.module, "/src/lib", opts)),
    ...sandpackUiKitFiles(kit, "nuxt", shadcnComponents),
    "/src/components/Block.vue": component,
    "/src/nuxt-shims.ts": `import { ref, type Ref } from "vue";

/** Sync stand-in for Nuxt useAsyncData — preview mocks resolve immediately. */
export function useAsyncData<T>(
  _key: string,
  handler: () => T,
): { data: Ref<T | null> } {
  const data = ref(null) as Ref<T | null>;
  try {
    data.value = handler() ?? null;
  } catch (e) {
    console.error("[dkit preview useAsyncData]", e);
    data.value = null;
  }
  return { data };
}
`,
    "/src/components/NuxtLink.vue": `<script setup lang="ts">
defineProps<{ to: string }>();
</script>
<template>
  <a :href="to"><slot /></a>
</template>
`,
    "/src/App.vue": `<script setup lang="ts">
import Block from "./components/Block.vue";
</script>
<template>
  <div class="${isMinimal ? "dkit-preview-pad" : "px-6 py-12"}">
    <Block ${propsLine} />
  </div>
</template>
`,
    "/src/styles.css": isMinimal
      ? `/* swapped at preview time for browser-default chrome */`
      : SANDPACK_THEME_CSS,
    "/src/main.ts": `import { createApp } from "vue";
import App from "./App.vue";
import NuxtLink from "./components/NuxtLink.vue";
import "./styles.css";

const app = createApp(App);
app.component("NuxtLink", NuxtLink);
app.mount("#app");
`,
    "/index.html": indexHtml,
    "/vite.config.ts": `import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "path";

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
`,
  };
}

export function buildBlockSandpackProject(
  blockId: string,
  info?: { title?: string; description?: string; assetOrigin?: string },
): BlockSandpackProject | null {
  const meta = BLOCK_META[blockId];
  if (!meta) return null;

  const variants: BlockSandpackProject["variants"] = {};
  const frameworks = new Set<PreviewFramework>();
  const opts = { assetOrigin: info?.assetOrigin };

  for (const kit of meta.uiKits) {
    const next = buildNextProject(blockId, kit, meta, opts);
    const nuxt = buildNuxtProject(blockId, kit, meta, opts);
    if (!next && !nuxt) continue;
    variants[kit] = { next, nuxt };
    if (next) frameworks.add("next");
    if (nuxt) frameworks.add("nuxt");
  }

  if (!Object.keys(variants).length) return null;

  return {
    blockId,
    title: info?.title ?? blockId,
    description: info?.description,
    frameworks: [...frameworks],
    uiKits: meta.uiKits,
    variants,
  };
}

export function buildModuleSandpackProjects(
  blocks: Array<{ id: string; title?: string; description?: string }>,
  opts: { assetOrigin?: string } = {},
): BlockSandpackProject[] {
  return blocks
    .map((b) =>
      buildBlockSandpackProject(b.id, {
        title: b.title,
        description: b.description,
        assetOrigin: opts.assetOrigin,
      }),
    )
    .filter((p): p is BlockSandpackProject => p !== null);
}
