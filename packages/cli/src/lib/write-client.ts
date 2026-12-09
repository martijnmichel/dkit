import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";
import { resolveAliasPath } from "./paths.js";

/**
 * logical collection name → type binding for schema fields.
 * `wireTypeName` is the Directus response / query shape (junctions, translations).
 * Public flat types stay on `typeName` for services → UI.
 * `schemaWire: true` uses the wire type in Schema even without multilocale
 * (needed for M2M junction fields like posts.categories).
 */
const COLLECTION_TYPES: Record<
  string,
  {
    moduleId: string;
    typeName: string;
    /** Schema type when multilocale is on (or when schemaWire is set) */
    wireTypeName?: string;
    /** Prefer wireTypeName in schema without multilocale (relation / junction shape). */
    schemaWire?: boolean;
    singleton?: boolean;
  }
> = {
  /* blog */
  posts: {
    moduleId: "blog",
    typeName: "BlogPost",
    wireTypeName: "BlogPostRow",
    schemaWire: true,
  },
  authors: {
    moduleId: "blog",
    typeName: "BlogAuthor",
    wireTypeName: "BlogAuthorRow",
  },
  categories: {
    moduleId: "blog",
    typeName: "BlogCategory",
    wireTypeName: "BlogCategoryRow",
  },
  posts_categories: { moduleId: "blog", typeName: "PostsCategoriesRow" },
  posts_translations: { moduleId: "blog", typeName: "BlogPostTranslation" },
  categories_translations: {
    moduleId: "blog",
    typeName: "BlogCategoryTranslation",
  },
  authors_translations: {
    moduleId: "blog",
    typeName: "BlogAuthorTranslation",
  },

  /* pages */
  pages: {
    moduleId: "pages",
    typeName: "SitePage",
    wireTypeName: "SitePageRow",
  },
  pages_translations: { moduleId: "pages", typeName: "SitePageTranslation" },

  /* page-builder */
  builder_pages: {
    moduleId: "page-builder",
    typeName: "BuilderPage",
    wireTypeName: "BuilderPageRow",
  },
  block_hero: {
    moduleId: "page-builder",
    typeName: "BlockHero",
    wireTypeName: "BlockHeroRow",
  },
  block_richtext: {
    moduleId: "page-builder",
    typeName: "BlockRichtext",
    wireTypeName: "BlockRichtextRow",
  },
  block_cta: {
    moduleId: "page-builder",
    typeName: "BlockCta",
    wireTypeName: "BlockCtaRow",
  },
  block_faq: {
    moduleId: "page-builder",
    typeName: "BlockFaq",
    wireTypeName: "BlockFaqRow",
  },
  block_faq_items: {
    moduleId: "page-builder",
    typeName: "BlockFaqItem",
    wireTypeName: "BlockFaqItemRow",
  },
  block_card_grid: {
    moduleId: "page-builder",
    typeName: "BlockCardGrid",
    wireTypeName: "BlockCardGridRow",
  },
  block_card_grid_cards: {
    moduleId: "page-builder",
    typeName: "BlockCardGridCard",
    wireTypeName: "BlockCardGridCardRow",
  },
  block_carousel: {
    moduleId: "page-builder",
    typeName: "BlockCarousel",
    wireTypeName: "BlockCarouselRow",
  },
  block_carousel_slides: {
    moduleId: "page-builder",
    typeName: "BlockCarouselSlide",
    wireTypeName: "BlockCarouselSlideRow",
  },
  block_featured_blog: {
    moduleId: "page-builder",
    typeName: "BlockFeaturedBlog",
  },
  block_featured_blog_posts: {
    moduleId: "page-builder",
    typeName: "BlockFeaturedBlogPostsRow",
  },
  block_contact: { moduleId: "page-builder", typeName: "BlockContact" },
  builder_pages_blocks: {
    moduleId: "page-builder",
    typeName: "BuilderPagesBlocksRow",
  },
  builder_pages_translations: {
    moduleId: "page-builder",
    typeName: "BuilderPageTranslation",
  },
  block_hero_translations: {
    moduleId: "page-builder",
    typeName: "BlockHeroTranslation",
  },
  block_richtext_translations: {
    moduleId: "page-builder",
    typeName: "BlockRichtextTranslation",
  },
  block_cta_translations: {
    moduleId: "page-builder",
    typeName: "BlockCtaTranslation",
  },
  block_faq_translations: {
    moduleId: "page-builder",
    typeName: "BlockFaqTranslation",
  },
  block_faq_items_translations: {
    moduleId: "page-builder",
    typeName: "BlockFaqItemTranslation",
  },
  block_card_grid_translations: {
    moduleId: "page-builder",
    typeName: "BlockCardGridTranslation",
  },
  block_card_grid_cards_translations: {
    moduleId: "page-builder",
    typeName: "BlockCardGridCardTranslation",
  },
  block_carousel_translations: {
    moduleId: "page-builder",
    typeName: "BlockCarouselTranslation",
  },
  block_carousel_slides_translations: {
    moduleId: "page-builder",
    typeName: "BlockCarouselSlideTranslation",
  },

  /* contact-form */
  form_submissions: { moduleId: "contact-form", typeName: "FormSubmission" },

  /* booking-form */
  booking_requests: { moduleId: "booking-form", typeName: "BookingRequest" },

  /* settings */
  site_settings: {
    moduleId: "settings",
    typeName: "SiteSettings",
    wireTypeName: "SiteSettingsRow",
    singleton: true,
  },
  site_settings_translations: {
    moduleId: "settings",
    typeName: "SiteSettingsTranslation",
  },

  /* navigation */
  nav_menus: {
    moduleId: "navigation",
    typeName: "NavMenu",
    wireTypeName: "NavMenuRow",
  },
  nav_items: {
    moduleId: "navigation",
    typeName: "NavItem",
    wireTypeName: "NavItemRow",
  },
  nav_menus_translations: {
    moduleId: "navigation",
    typeName: "NavMenuTranslation",
  },
  nav_items_translations: {
    moduleId: "navigation",
    typeName: "NavItemTranslation",
  },

  /* faq */
  faq_items: {
    moduleId: "faq",
    typeName: "FaqItem",
    wireTypeName: "FaqItemRow",
  },
  faq_items_translations: {
    moduleId: "faq",
    typeName: "FaqItemTranslation",
  },

  /* testimonials */
  testimonials: {
    moduleId: "testimonials",
    typeName: "Testimonial",
    wireTypeName: "TestimonialRow",
  },
  testimonials_translations: {
    moduleId: "testimonials",
    typeName: "TestimonialTranslation",
  },

  /* projects */
  projects: {
    moduleId: "projects",
    typeName: "Project",
    wireTypeName: "ProjectRow",
  },
  projects_translations: {
    moduleId: "projects",
    typeName: "ProjectTranslation",
  },

  /* services */
  services: {
    moduleId: "services",
    typeName: "Service",
    wireTypeName: "ServiceRow",
  },
  services_translations: {
    moduleId: "services",
    typeName: "ServiceTranslation",
  },

  /* team */
  team_members: {
    moduleId: "team",
    typeName: "TeamMember",
    wireTypeName: "TeamMemberRow",
  },
  team_members_translations: {
    moduleId: "team",
    typeName: "TeamMemberTranslation",
  },
};

/**
 * Write lib/dkit/client.ts + schema.ts.
 * Schema keys use physical collection names so `readItems(collections.posts)` type-checks.
 */
export function writeClient(
  projectRoot: string,
  config: DkitProjectConfig,
  collectionMap: Record<string, string> = config.collections ?? {},
): { client: string; schema: string } {
  const libDir = resolveAliasPath(config.aliases.lib, projectRoot);
  fs.mkdirSync(libDir, { recursive: true });

  const installed = new Set(Object.keys(config.modules ?? {}));

  const importsByModule = new Map<string, Set<string>>();
  const schemaFields: string[] = [];

  const useWire = Boolean(config.multilocale);

  for (const [logical, physical] of Object.entries(collectionMap)) {
    const binding = COLLECTION_TYPES[logical];
    if (!binding) continue;
    if (!installed.has(binding.moduleId)) continue;

    const schemaType =
      binding.wireTypeName && (useWire || binding.schemaWire)
        ? binding.wireTypeName
        : binding.typeName;

    let set = importsByModule.get(binding.moduleId);
    if (!set) {
      set = new Set();
      importsByModule.set(binding.moduleId, set);
    }
    set.add(schemaType);
    // Regular collections must be arrays — bare objects are singletons in @directus/sdk
    const typeExpr = binding.singleton ? schemaType : `${schemaType}[]`;
    schemaFields.push(`  ${JSON.stringify(physical)}: ${typeExpr};`);
  }

  const importLines = [...importsByModule.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([moduleId, types]) => {
      const names = [...types].sort().join(", ");
      return `import type { ${names} } from "./${moduleId}.types";`;
    });

  // When languages collection is in the map, emit an inline Language type and
  // add it to the schema so translation relations type-check.
  const languagesPhysical = collectionMap["languages"];
  let languageInlineType = "";
  if (languagesPhysical) {
    languageInlineType = `export type Language = { code: string; name: string; direction?: string };\n`;
    schemaFields.push(
      `  ${JSON.stringify(languagesPhysical)}: Language[];`,
    );
  }

  const schemaFile = path.join(libDir, "schema.ts");
  const schemaContents = `/** Generated by dkit — Directus SDK schema for installed modules.
 * Collection values are arrays (regular collections). Singletons would be bare objects.
 */
${importLines.length ? `${importLines.join("\n")}\n` : ""}${languageInlineType}
export type Schema = {
${schemaFields.length ? `${schemaFields.join("\n")}\n` : ""}
};
`;
  fs.writeFileSync(schemaFile, schemaContents, "utf8");

  const clientFile = path.join(libDir, "client.ts");
  const clientContents = `/** Generated by dkit — shared typed Directus client + asset helpers.
 * Modules must import getDirectus / directusFileId / directusAssetUrl from here —
 * never redefine them in lib/dkit/<module>.ts.
 *
 * Typing pipeline: module *.types → schema (Schema) → this client → services → UI.
 */
import {
  aggregate,
  createDirectus,
  createItem,
  readItem,
  readItems,
  readSingleton,
  rest,
} from "@directus/sdk";
import type { Schema } from "./schema";

export type { Schema } from "./schema";

export type DirectusFileRef = { id: string };

export type Client = ReturnType<typeof createClient>;

function directusBaseUrl(): string | undefined {
  return (
    process.env.DIRECTUS_URL ||
    process.env.NEXT_PUBLIC_DIRECTUS_URL ||
    process.env.NUXT_PUBLIC_DIRECTUS_URL ||
    undefined
  );
}

/** Browser-facing origin for /assets (may differ from server-side DIRECTUS_URL). */
function directusPublicUrl(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_DIRECTUS_URL ||
    process.env.DIRECTUS_PUBLIC_URL ||
    process.env.NUXT_PUBLIC_DIRECTUS_URL ||
    directusBaseUrl()
  );
}

function createClient(url: string) {
  return createDirectus<Schema>(url).with(rest());
}

/**
 * Log soft-fail query problems in development.
 * Production stays quiet so empty lists don’t spam logs.
 */
export function queryFailed(context: string, err?: unknown): void {
  if (process.env.NODE_ENV === "production") return;
  if (err !== undefined) {
    console.error(\`[dkit] \${context}\`, err);
  } else {
    console.warn(\`[dkit] \${context}\`);
  }
}

/**
 * Server-side Directus client (public role / no admin token).
 * Returns null when DIRECTUS_URL is unset so pages can fail soft.
 */
export function getDirectus(): Client | null {
  const url = directusBaseUrl();
  if (!url) {
    queryFailed(
      "DIRECTUS_URL is unset — helpers return empty. Set DIRECTUS_URL in .env.local (Next) or NUXT_PUBLIC_DIRECTUS_URL / runtimeConfig (Nuxt).",
    );
    return null;
  }
  return createClient(url);
}

/** Normalize a string id or expanded file object to a file id. */
export function directusFileId(
  value: string | DirectusFileRef | null | undefined,
): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.id ?? null;
}

/** Public asset URL for a Directus file id. */
export function directusAssetUrl(
  fileId: string,
  baseUrl = directusPublicUrl(),
): string | null {
  const base = baseUrl?.replace(/\\/$/, "");
  if (!base || !fileId) return null;
  return \`\${base}/assets/\${fileId}\`;
}

export { aggregate, createItem, readItem, readItems, readSingleton };
`;
  fs.writeFileSync(clientFile, clientContents, "utf8");

  return { client: clientFile, schema: schemaFile };
}

/** @deprecated use writeClient */
export function writeClientHelper(
  projectRoot: string,
  config: DkitProjectConfig,
): string {
  return writeClient(projectRoot, config).client;
}
