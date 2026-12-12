import { z } from "zod";

export const ModuleInstallConfigSchema = z.object({
  /** App route base, e.g. "/blog" or "/news" */
  basePath: z.string().optional(),
  /** Blocks installed for this module */
  blocks: z.array(z.string()).optional(),
  /**
   * Which installed block is scaffolded for each slot’s route.
   * e.g. `{ "list": "blog-list-cards", "detail": "blog-detail" }`
   * Routes import that block file directly (no module barrel).
   */
  slots: z.record(z.string()).optional(),
});

/**
 * Preferred UI kit when installing blocks (`dkit.json`).
 * Same values as block `uiKits`: shadcn (tokens / shadcn-vue on Nuxt) | minimal.
 * If a block does not ship the preferred kit, CLI falls back to that block's first kit.
 */
export const UiAdapterSchema = z.enum(["shadcn", "minimal"]);
export type UiAdapter = z.infer<typeof UiAdapterSchema>;

/** How `lib/dkit/locale.ts` resolves the request locale for Directus content. */
export const LocaleAdapterSchema = z.enum([
  "none",
  "next-intl",
  "i18next",
  "custom",
]);
export type LocaleAdapter = z.infer<typeof LocaleAdapterSchema>;

export const DkitProjectConfigSchema = z.object({
  $schema: z.string().optional(),
  framework: z.enum(["next", "nuxt"]).default("next"),
  /** How block UI maps to the host design system */
  uiAdapter: UiAdapterSchema.default("shadcn"),
  /**
   * shadcn preset used at create / first init (`nova`, `rhea`, opaque code, …).
   * Passed to `shadcn init --preset` so UI components match the chosen style.
   */
  shadcnPreset: z.string().min(1).optional(),
  aliases: z
    .object({
      components: z.string().default("@/components/dkit"),
      lib: z.string().default("@/lib/dkit"),
    })
    .default({}),
  registry: z.string().url().optional(),
  /**
   * License key for premium registry items (`dkit login`).
   * Prefer env `DKIT_LICENSE_KEY` in CI; do not commit secrets.
   */
  licenseKey: z.string().min(1).optional(),
  /** Authenticated premium registry API base (default https://dkit.run/api) */
  registryApi: z.string().url().optional(),
  tailwind: z.boolean().default(true),
  /**
   * Prepended to every collection name on install.
   * Registry sources use logical names (`posts`); applied as `dkit_posts`.
   * Override in dkit.json or pass `--prefix` / interactive prompt.
   */
  collectionPrefix: z.string().default("dkit_"),
  /**
   * When true, modules with `multilocale.supported` install Directus
   * translations overlays (or submission-locale for inbox modules).
   * Locked at first schema apply — do not flip without a migration.
   */
  multilocale: z.boolean().default(false),
  /** Default content locale code (matches `languages.code`). */
  defaultLocale: z.string().default("en-US"),
  /**
   * Content locale codes for Directus `languages` (and next-intl scaffold).
   * Source of truth for which languages exist — not inferred from adapters on every add.
   */
  locales: z.array(z.string().min(1)).optional(),
  /** Bridge for `getRequestLocale()` in generated `lib/dkit/locale.ts`. */
  localeAdapter: LocaleAdapterSchema.default("none"),
  /**
   * Next.js App Router folder for locale-prefixed routes (e.g. `[locale]`).
   * When set, `dkit add` scaffolds under `app/[locale]/…`.
   * Empty string disables locale folder prefixing.
   */
  localeFolder: z.string().optional(),
  /** Logical → physical collection names (merged across installs) */
  collections: z.record(z.string()).default({}),
  /** Per-module install choices (basePath, etc.) */
  modules: z.record(ModuleInstallConfigSchema).default({}),
  /**
   * Set by `dkit create` when frontend was written but Directus schema
   * was deferred (compose written, token not ready yet).
   * Clear with `dkit create --continue`.
   */
  recipePending: z
    .object({
      id: z.string().min(1),
      seed: z.boolean().default(true),
    })
    .optional(),
  /** Last installed recipe id (informational) */
  recipe: z.string().min(1).optional(),
  /**
   * Non-secret hosting pointer (Railway project + service ids).
   * Secrets stay in `.env.local` / provider env — never put tokens here.
   */
  host: z
    .object({
      provider: z.literal("railway"),
      projectId: z.string().min(1),
      environmentId: z.string().min(1),
      services: z
        .object({
          /** Directus (CMS) service id */
          directus: z.string().min(1).optional(),
          /** Next frontend service id */
          web: z.string().min(1).optional(),
        })
        .default({}),
      dashboardUrl: z.string().url().optional(),
    })
    .optional(),
});

export type DkitProjectConfig = z.infer<typeof DkitProjectConfigSchema>;
export type ModuleInstallConfig = z.infer<typeof ModuleInstallConfigSchema>;

export const DEFAULT_PROJECT_CONFIG: DkitProjectConfig = {
  framework: "next",
  uiAdapter: "shadcn",
  aliases: {
    components: "@/components/dkit",
    lib: "@/lib/dkit",
  },
  tailwind: true,
  collectionPrefix: "dkit_",
  multilocale: false,
  defaultLocale: "en-US",
  localeAdapter: "none",
  collections: {},
  modules: {},
};

/**
 * Unique content locales for the project, `defaultLocale` first.
 * Falls back to `[defaultLocale]` when `locales` is missing/empty.
 */
export function resolveProjectLocales(
  config: Pick<DkitProjectConfig, "defaultLocale" | "locales">,
): string[] {
  const defaultLocale = (config.defaultLocale ?? "en-US").trim() || "en-US";
  const fromConfig = (config.locales ?? [])
    .map((c) => c.trim())
    .filter(Boolean);
  const ordered: string[] = [];
  const seen = new Set<string>();
  const push = (code: string) => {
    if (seen.has(code)) return;
    seen.add(code);
    ordered.push(code);
  };
  push(defaultLocale);
  for (const code of fromConfig) push(code);
  return ordered;
}

/** Parse a comma/space-separated locales string from CLI or prompts. */
export function parseLocalesList(raw: string | undefined | null): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(/[,;\s]+/)
    .map((c) => c.trim())
    .filter(Boolean);
}

/** Normalize to a dynamic segment name: `locale` → `[locale]`. */
export function normalizeLocaleFolder(
  raw: string | null | undefined,
): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\[[^\]]+\]$/.test(trimmed)) return trimmed;
  if (/^[a-zA-Z_][\w]*$/.test(trimmed)) return `[${trimmed}]`;
  return trimmed;
}

/** Normalize prefix: empty string allowed; ensure trailing underscore when non-empty and alphanumeric end */
export function normalizeCollectionPrefix(raw: string | undefined): string {
  if (raw === undefined || raw === null) return "dkit_";
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "-") return "";
  if (/^[a-zA-Z][a-zA-Z0-9_]*_$/.test(trimmed)) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9_]*$/.test(trimmed)) return `${trimmed}_`;
  return trimmed;
}

/** Collections that must keep their logical name even when a prefix is set. */
const UNPREFIXED_COLLECTIONS = new Set(["languages"]);

export function prefixedCollection(
  logicalName: string,
  prefix: string,
): string {
  const p = normalizeCollectionPrefix(prefix);
  if (!p) return logicalName;
  // Never prefix Directus system collections (e.g. directus_files)
  if (logicalName.startsWith("directus_")) return logicalName;
  // Shared multilocales table — keep unprefixed to match Directus conventions
  if (UNPREFIXED_COLLECTIONS.has(logicalName)) return logicalName;
  if (logicalName.startsWith(p)) return logicalName;
  return `${p}${logicalName}`;
}
