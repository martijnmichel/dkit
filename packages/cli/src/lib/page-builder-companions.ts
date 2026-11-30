import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";
import { resolveAliasPath } from "./paths.js";
import type { LoadedModule } from "./registry.js";

const PEER_MODULES = ["blog", "contact-form"] as const;
type PeerModule = (typeof PEER_MODULES)[number];

type RestSnapshot = {
  format?: string;
  collections?: unknown[];
  relations?: Array<{
    meta?: { one_allowed_collections?: string[] | null };
    [key: string]: unknown;
  }>;
  extend_m2a?: string[];
};

type AccessBundle = {
  policies?: unknown[];
  permissions?: unknown[];
  access?: unknown[];
};

type SeedBundle = {
  files?: unknown[];
  items?: Record<string, Record<string, unknown>[]>;
};

function readJson<T>(file: string): T | undefined {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

function mergeSeed(
  base: SeedBundle | undefined,
  extra: SeedBundle | undefined,
): SeedBundle | undefined {
  if (!base && !extra) return undefined;
  if (!extra) return base;
  if (!base) return extra;
  const items: Record<string, Record<string, unknown>[]> = {
    ...(base.items ?? {}),
  };
  for (const [collection, rows] of Object.entries(extra.items ?? {})) {
    items[collection] = [...(items[collection] ?? []), ...rows];
  }
  return {
    files: [...(base.files ?? []), ...(extra.files ?? [])],
    items,
  };
}

function extendM2aAllowlist(
  snapshot: RestSnapshot,
  extras: string[],
): RestSnapshot {
  if (!extras.length) return snapshot;
  const relations = (snapshot.relations ?? []).map((rel) => {
    const allowed = rel.meta?.one_allowed_collections;
    if (!Array.isArray(allowed)) return rel;
    const merged = [...allowed];
    for (const id of extras) {
      if (!merged.includes(id)) merged.push(id);
    }
    return {
      ...rel,
      meta: {
        ...rel.meta,
        one_allowed_collections: merged,
      },
    };
  });
  return { ...snapshot, relations };
}

/**
 * Merge page-builder companion schema/access/seed for peers already installed
 * (or being installed in the same `dkit add` plan). Re-run
 * `dkit add page-builder` after adding blog / contact-form to unlock blocks.
 */
export function applyPageBuilderCompanions(
  mod: LoadedModule,
  installedModuleIds: Iterable<string>,
): { module: LoadedModule; unlocked: PeerModule[] } {
  if (mod.manifest.id !== "page-builder") {
    return { module: mod, unlocked: [] };
  }

  const installed = new Set(installedModuleIds);
  const unlocked: PeerModule[] = [];
  let snapshot = (mod.snapshot ?? { format: "dkit.rest", collections: [], relations: [] }) as RestSnapshot;
  let access = (mod.access ?? {}) as AccessBundle;
  let seed = mod.seed as SeedBundle | undefined;
  const collections = [...mod.manifest.collections];
  const m2aExtras: string[] = [];

  for (const peer of PEER_MODULES) {
    if (!installed.has(peer)) continue;
    unlocked.push(peer);

    const schemaPath = path.join(mod.dir, "schema", "companions", `${peer}.json`);
    const accessPath = path.join(mod.dir, "access", "companions", `${peer}.json`);
    const seedPath = path.join(mod.dir, "services", "companions", `${peer}.seed.json`);

    const companion = readJson<RestSnapshot>(schemaPath);
    if (companion) {
      snapshot = {
        ...snapshot,
        collections: [
          ...(snapshot.collections ?? []),
          ...(companion.collections ?? []),
        ],
        relations: [
          ...(snapshot.relations ?? []),
          ...(companion.relations ?? []),
        ],
      };
      if (Array.isArray(companion.extend_m2a)) {
        m2aExtras.push(...companion.extend_m2a);
      }
      for (const col of companion.collections ?? []) {
        const name =
          col && typeof col === "object" && "collection" in col
            ? String((col as { collection: string }).collection)
            : null;
        if (name && !collections.includes(name)) collections.push(name);
      }
    }

    const companionAccess = readJson<AccessBundle>(accessPath);
    if (companionAccess?.permissions?.length) {
      access = {
        ...access,
        permissions: [
          ...(access.permissions ?? []),
          ...companionAccess.permissions,
        ],
      };
    }

    const companionSeed = readJson<SeedBundle>(seedPath);
    if (companionSeed) {
      seed = mergeSeed(seed, companionSeed);
    }
  }

  if (m2aExtras.length) {
    snapshot = extendM2aAllowlist(snapshot, m2aExtras);
  }

  return {
    module: {
      ...mod,
      snapshot,
      access,
      seed,
      manifest: {
        ...mod.manifest,
        collections,
      },
    },
    unlocked,
  };
}

/**
 * Generated soft peers so page-renderer / lib can import blog + contact
 * without breaking installs that only have page-builder.
 */
export function writePageBuilderPeers(
  projectRoot: string,
  config: DkitProjectConfig,
): string | null {
  const installed = new Set(Object.keys(config.modules ?? {}));
  if (!installed.has("page-builder")) return null;

  const libDir = resolveAliasPath(config.aliases.lib, projectRoot);
  fs.mkdirSync(libDir, { recursive: true });
  const file = path.join(libDir, "page-builder-peers.tsx");

  const hasBlog = installed.has("blog");
  const hasContact = installed.has("contact-form");
  const componentsAlias = config.aliases.components.replace(/\/$/, "");

  const lines: string[] = [
    `/** Generated by dkit — soft peers for page-builder (blog / contact-form).`,
    ` * Re-run \`dkit add page-builder\` after installing peers to unlock schema + this file.`,
    ` */`,
    ``,
  ];

  if (hasBlog) {
    lines.push(
      `import { getBlogPosts } from "./blog";`,
      ``,
      `export async function fetchLatestBlogPosts(options: {`,
      `  limit?: number;`,
      `  category?: string;`,
      `} = {}) {`,
      `  return getBlogPosts({`,
      `    limit: options.limit ?? 3,`,
      `    category: options.category,`,
      `    status: "published",`,
      `  });`,
      `}`,
      ``,
    );
  } else {
    lines.push(
      `export async function fetchLatestBlogPosts(_options?: {`,
      `  limit?: number;`,
      `  category?: string;`,
      `}) {`,
      `  return [] as Array<{`,
      `    id: string;`,
      `    title: string;`,
      `    slug: string;`,
      `    excerpt?: string | null;`,
      `    published_at?: string | null;`,
      `    featured_image?: string | { id: string } | null;`,
      `  }>;`,
      `}`,
      ``,
    );
  }

  if (hasContact) {
    lines.push(
      `export { ContactForm as PageBuilderContactForm } from "${componentsAlias}/contact-form";`,
      `export const contactFormInstalled = true;`,
      ``,
    );
  } else {
    lines.push(
      `export function PageBuilderContactForm() {`,
      `  return null;`,
      `}`,
      `export const contactFormInstalled = false;`,
      ``,
    );
  }

  lines.push(
    `export const peers = {`,
    `  blog: ${hasBlog ? "true" : "false"},`,
    `  contactForm: ${hasContact ? "true" : "false"},`,
    `} as const;`,
    ``,
  );

  fs.writeFileSync(file, lines.join("\n"), "utf8");
  return file;
}
