import { z } from "zod";

export const FrameworkSchema = z.enum(["next", "nuxt", "sveltekit", "astro"]);
export type Framework = z.infer<typeof FrameworkSchema>;

/**
 * How block UI binds to the host design system.
 * - shadcn: theme tokens (Next shadcn/ui or Nuxt shadcn-vue — same kit id)
 * - minimal: semantic HTML + `.dkit-prose` only
 */
export const UiKitSchema = z.enum(["shadcn", "minimal"]);
export type UiKit = z.infer<typeof UiKitSchema>;

export const LayerSchema = z.enum([
  "schema",
  "access",
  "services",
  "types",
  "ui",
]);
export type Layer = z.infer<typeof LayerSchema>;

const DirectusRangeSchema = z.object({
  min: z.string().default("11.0.0"),
});

/** Named UI slots (list, detail, …) with a default block + alternate templates */
export const TemplateSlotSchema = z.object({
  default: z.string(),
  options: z.array(z.string()).default([]),
});

export type TemplateSlot = z.infer<typeof TemplateSlotSchema>;

/**
 * App route owned by a UI component (under the module basePath).
 * Omit on embed-only components — install UI without scaffolding a page.
 */
export const BlockRouteKindSchema = z.enum(["index", "slug", "static"]);
export type BlockRouteKind = z.infer<typeof BlockRouteKindSchema>;

export const BlockRouteSchema = z.object({
  kind: BlockRouteKindSchema,
});
export type BlockRoute = z.infer<typeof BlockRouteSchema>;

/**
 * How a module participates when project `multilocale` is true.
 * - translations: Directus built-in translations overlays
 * - submission-locale: inbox modules — add a `locale` field on submissions
 */
export const ModuleMultilocaleSchema = z.object({
  supported: z.boolean().default(true),
  mode: z.enum(["translations", "submission-locale"]).default("translations"),
});
export type ModuleMultilocale = z.infer<typeof ModuleMultilocaleSchema>;

/** Commercial gate for registry items (open-core). Omit or tier free = MIT/public. */
export const AccessProductSchema = z.enum([
  "page-builder",
  "cart",
  "ui-pro",
  "recipe-restaurant",
]);
export type AccessProduct = z.infer<typeof AccessProductSchema>;

/** Docs sidebar / catalog grouping for modules (single primary home). */
export const ModuleCategorySchema = z.enum([
  "site-chrome",
  "content",
  "commerce",
  "hospitality",
  "people-places",
  "forms",
]);
export type ModuleCategory = z.infer<typeof ModuleCategorySchema>;

export const MODULE_CATEGORY_META: Record<
  ModuleCategory,
  { title: string; order: number }
> = {
  "site-chrome": { title: "Site chrome", order: 0 },
  content: { title: "Content", order: 1 },
  commerce: { title: "Commerce", order: 2 },
  hospitality: { title: "Hospitality", order: 3 },
  "people-places": { title: "People & places", order: 4 },
  forms: { title: "Forms", order: 5 },
};

export const ItemAccessSchema = z.object({
  tier: z.enum(["free", "premium"]).default("free"),
  /** Stripe/Kurbo product entitlement required when tier is premium */
  product: AccessProductSchema.optional(),
  /** One-time USD list price (catalog / www); informational */
  priceUsd: z.number().positive().optional(),
});
export type ItemAccess = z.infer<typeof ItemAccessSchema>;

export function isPremiumAccess(
  access: ItemAccess | undefined | null,
): boolean {
  return access?.tier === "premium";
}

export function resolveItemAccess(
  access: ItemAccess | undefined | null,
): ItemAccess {
  if (!access) return { tier: "free" };
  if (access.tier === "premium" && !access.product) {
    throw new Error("Premium registry items require access.product");
  }
  return access;
}

export const ModuleManifestSchema = z.object({
  $schema: z.string().optional(),
  type: z.literal("dkit:module"),
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  version: z.string(),
  /** Docs sidebar group (one primary category) */
  category: ModuleCategorySchema.optional(),
  directus: DirectusRangeSchema.default({ min: "11.0.0" }),
  dependencies: z.array(z.string()).default([]),
  registryDependencies: z.array(z.string()).default([]),
  layers: z.array(LayerSchema).default(["schema", "access", "types"]),
  /** Fallback when templates is absent */
  defaultBlocks: z.array(z.string()).default([]),
  /**
   * Prefer this for multi-template modules:
   * { "list": { "default": "blog-list", "options": ["blog-list", "blog-list-cards"] }, ... }
   */
  templates: z.record(TemplateSlotSchema).optional(),
  collections: z.array(z.string()).default([]),
  /** Default frontend route base (user can override when routes collide) */
  defaultBasePath: z.string().optional(),
  /** Content / submission locale support when project `multilocale` is on */
  multilocale: ModuleMultilocaleSchema.optional(),
  /** Open-core access; default free when omitted */
  access: ItemAccessSchema.optional(),
});

export type ModuleManifest = z.infer<typeof ModuleManifestSchema>;

export const BlockManifestSchema = z.object({
  $schema: z.string().optional(),
  type: z.literal("dkit:block"),
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  version: z.string(),
  directus: DirectusRangeSchema.default({ min: "11.0.0" }),
  dependencies: z.array(z.string()).default([]),
  registryDependencies: z.array(z.string()).default([]),
  frameworks: z.array(FrameworkSchema).default(["next"]),
  /**
   * UI kits this component ships. Layout lives under `ui/{kit}/{framework}/`.
   * Not every block needs every kit — omit unsupported ones.
   */
  uiKits: z.array(UiKitSchema).default(["shadcn"]),
  /**
   * shadcn/ui (or shadcn-vue) component ids required when uiAdapter is shadcn.
   * CLI auto-runs `shadcn add` for any that are missing (e.g. button, input).
   */
  shadcnComponents: z.array(z.string()).default([]),
  /** Which module slot this template fills (list | detail | form | …) */
  slot: z.string().optional(),
  /**
   * App route this component owns under the module basePath.
   * Omit for embed-only UI (install files, no page scaffold).
   * - index: basePath itself (list)
   * - slug: basePath/[slug] (detail)
   * - static: basePath as a single page (form)
   */
  route: BlockRouteSchema.optional(),
  layers: z.array(LayerSchema).default(["ui"]),
  /** Open-core access; default free when omitted */
  access: ItemAccessSchema.optional(),
});

export type BlockManifest = z.infer<typeof BlockManifestSchema>;

/** One module inside a multi-module recipe install plan. */
export const RecipeModuleSpecSchema = z.object({
  id: z.string().min(1),
  /** Override module defaultBasePath */
  basePath: z.string().optional(),
  /** Explicit blocks (skips module template defaults when set) */
  blocks: z.array(z.string()).optional(),
  /** Slot overrides: list=blog-list-cards */
  template: z.record(z.string()).optional(),
});
export type RecipeModuleSpec = z.infer<typeof RecipeModuleSpecSchema>;

/**
 * Multi-module site recipe (`dkit create <recipe>`).
 * Does not include page-builder — buy/add that module separately.
 */
export const RecipeManifestSchema = z.object({
  $schema: z.string().optional(),
  type: z.literal("dkit:recipe"),
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  version: z.string(),
  modules: z.array(RecipeModuleSpecSchema).min(1),
  /** When true, create asks / accepts --multilocale */
  multilocale: z
    .object({
      supported: z.boolean().default(false),
    })
    .optional(),
  access: ItemAccessSchema.optional(),
  /**
   * Default shadcn style for `dkit create` / demos (`nova`, `sera`, …).
   * `--preset` overrides; interactive create uses this as the select default.
   */
  shadcnPreset: z.string().min(1).optional(),
  /** Relative site overlay under the recipe dir (default site/next/shadcn) */
  sitePath: z.string().optional(),
});
export type RecipeManifest = z.infer<typeof RecipeManifestSchema>;

/** Pick preferred kit if the block ships it; otherwise first available. */
export function resolveUiKit(
  available: UiKit[] | undefined,
  preferred?: UiKit | null,
): UiKit {
  const kits = available?.length ? available : (["shadcn"] as UiKit[]);
  if (preferred && kits.includes(preferred)) return preferred;
  return kits[0]!;
}

export const RegistryItemSchema = z.discriminatedUnion("type", [
  ModuleManifestSchema,
  BlockManifestSchema,
  RecipeManifestSchema,
]);

export type RegistryItem = z.infer<typeof RegistryItemSchema>;

export const RegistryIndexItemSchema = z.object({
  id: z.string(),
  type: z.enum(["dkit:module", "dkit:block", "dkit:recipe"]),
  title: z.string(),
  description: z.string(),
  version: z.string(),
  /**
   * Relative path under the registry root. Empty/omitted for remote-only
   * premium catalog stubs in the public index.
   */
  path: z.string().optional(),
  /** When true, CLI fetches the item from the authenticated registry API */
  remote: z.boolean().optional(),
  access: ItemAccessSchema.optional(),
  /** Module docs sidebar group */
  category: ModuleCategorySchema.optional(),
  defaultBlocks: z.array(z.string()).optional(),
  templates: z
    .record(
      z.object({
        default: z.string(),
        options: z.array(z.string()).optional(),
      }),
    )
    .optional(),
  registryDependencies: z.array(z.string()).optional(),
  slot: z.string().optional(),
  route: BlockRouteSchema.optional(),
  uiKits: z.array(UiKitSchema).optional(),
  frameworks: z.array(FrameworkSchema).optional(),
  /** Recipe module ids (index summary) */
  modules: z.array(z.string()).optional(),
  /** Recipe default shadcn style (create / demos) */
  shadcnPreset: z.string().min(1).optional(),
  multilocale: z
    .object({
      supported: z.boolean().optional(),
    })
    .optional(),
});

export type RegistryIndexItem = z.infer<typeof RegistryIndexItemSchema>;

export const RegistryIndexSchema = z.object({
  name: z.string(),
  homepage: z.string().url().optional(),
  version: z.string().optional(),
  items: z.array(RegistryIndexItemSchema),
});

export type RegistryIndex = z.infer<typeof RegistryIndexSchema>;
