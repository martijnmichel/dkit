import fs from "node:fs";
import path from "node:path";
import {
  BlockManifestSchema,
  ModuleManifestSchema,
  RegistryIndexSchema,
  type BlockManifest,
  type DkitProjectConfig,
  type Framework,
  type ModuleManifest,
  type RegistryIndex,
  type RegistryItem,
  resolveUiKit,
  type UiKit,
} from "@dkit/shared";
import { getBundledRegistryRoot } from "./paths.js";
import {
  needsPremiumFetch,
  resolvePremiumItemDir,
} from "./premium-fetch.js";
import {
  resolveDefaultBlocksFromTemplates,
  type TemplateOverrides,
} from "./templates.js";

export type LoadedModule = {
  manifest: ModuleManifest;
  dir: string;
  snapshot?: unknown;
  access?: unknown;
  flows?: unknown;
  seed?: unknown;
  /** Preferred: lib/dkit/{id}.ts from modules/{id}/lib.ts */
  libFile?: string;
  /** Type-only module file → lib/dkit/{id}.types.ts (breaks client↔schema cycles) */
  typesFile?: string;
  /** Legacy types/ folder (only used when lib.ts is absent) */
  typesFiles: string[];
  /**
   * Logical collections to register after overlay resolution.
   * Defaults to manifest.collections; expands for translation tables.
   */
  resolvedCollections?: string[];
};

export type LoadedBlock = {
  manifest: BlockManifest;
  dir: string;
  framework: Framework;
  uiKit: UiKit;
  uiFiles: Array<{ abs: string; rel: string }>;
};

export async function loadRegistryIndex(
  registryUrlOrPath?: string,
): Promise<{ index: RegistryIndex; root: string; remote: boolean }> {
  if (registryUrlOrPath?.startsWith("http")) {
    const base = registryUrlOrPath.replace(/\/$/, "");
    const res = await fetch(`${base}/registry.json`);
    if (!res.ok) throw new Error(`Failed to fetch registry: ${res.status}`);
    const index = RegistryIndexSchema.parse(await res.json());
    return { index, root: base, remote: true };
  }

  const root = registryUrlOrPath ?? getBundledRegistryRoot();
  const file = path.join(root, "registry.json");
  if (!fs.existsSync(file)) {
    throw new Error(`Registry not found at ${file}`);
  }
  const index = RegistryIndexSchema.parse(
    JSON.parse(fs.readFileSync(file, "utf8")),
  );
  return { index, root, remote: false };
}

export async function loadItem(
  id: string,
  registryUrlOrPath?: string,
  framework: Framework = "next",
  preferredUiKit?: UiKit,
  projectConfig?: DkitProjectConfig | null,
): Promise<
  | { kind: "module"; item: LoadedModule }
  | { kind: "block"; item: LoadedBlock }
> {
  const { index, root, remote } = await loadRegistryIndex(registryUrlOrPath);
  const entry = index.items.find((i) => i.id === id);
  if (!entry) {
    throw new Error(
      `Unknown registry item "${id}". Run \`dkit list\` to see available modules and blocks.`,
    );
  }

  let dir: string;
  if (needsPremiumFetch(entry)) {
    dir = await resolvePremiumItemDir(entry, projectConfig);
  } else if (remote) {
    throw new Error(
      `Remote free registry fetch is not supported for "${id}" yet — use the bundled registry.`,
    );
  } else if (!entry.path) {
    throw new Error(`Registry item "${id}" has no path`);
  } else {
    dir = path.join(root, entry.path);
  }

  if (entry.type === "dkit:module") {
    return { kind: "module", item: loadModuleDir(dir) };
  }
  return { kind: "block", item: loadBlockDir(dir, framework, preferredUiKit) };
}

function loadModuleDir(dir: string): LoadedModule {
  const manifest = ModuleManifestSchema.parse(
    JSON.parse(fs.readFileSync(path.join(dir, "module.json"), "utf8")),
  );
  const snapshotPath = path.join(dir, "schema", "snapshot.json");
  const accessPath = path.join(dir, "access", "policies.json");
  const flowsPath = path.join(dir, "services", "flows.json");
  const seedPath = path.join(dir, "services", "seed.json");
  const libPath = path.join(dir, "lib.ts");
  const typesPath = path.join(dir, "types.ts");
  const typesDir = path.join(dir, "types");

  const libFile = fs.existsSync(libPath) ? libPath : undefined;
  const typesFile = fs.existsSync(typesPath) ? typesPath : undefined;
  const typesFiles: string[] = [];
  if (!libFile && !typesFile && fs.existsSync(typesDir)) {
    for (const f of fs.readdirSync(typesDir)) {
      if (f.endsWith(".ts")) typesFiles.push(path.join(typesDir, f));
    }
  }

  return {
    manifest,
    dir,
    snapshot: readJsonIfExists(snapshotPath),
    access: readJsonIfExists(accessPath),
    flows: readJsonIfExists(flowsPath),
    seed: loadSeedBundle(path.join(dir, "services"), seedPath),
    libFile,
    typesFile,
    typesFiles,
    resolvedCollections: [...manifest.collections],
  };
}

/**
 * When project `multilocale` is on and the module supports it, prefer
 * `*.multilocale.*` overlays for schema / access / seed / lib / types.
 */
export function resolveModuleArtifacts(
  mod: LoadedModule,
  config: DkitProjectConfig,
): LoadedModule {
  const capability = mod.manifest.multilocale;
  if (!config.multilocale || capability?.supported === false) {
    return mod;
  }

  const dir = mod.dir;
  const snapshotPath = path.join(dir, "schema", "snapshot.multilocale.json");
  const accessPath = path.join(dir, "access", "policies.multilocale.json");
  const seedPath = path.join(dir, "services", "seed.multilocale.json");
  const libPath = path.join(dir, "lib.multilocale.ts");
  const typesPath = path.join(dir, "types.multilocale.ts");

  const snapshot = fs.existsSync(snapshotPath)
    ? readJsonIfExists(snapshotPath)
    : mod.snapshot;
  const access = fs.existsSync(accessPath)
    ? readJsonIfExists(accessPath)
    : mod.access;
  const seed = fs.existsSync(seedPath)
    ? loadSeedBundle(path.join(dir, "services"), seedPath)
    : mod.seed;
  const libFile = fs.existsSync(libPath) ? libPath : mod.libFile;
  const typesFile = fs.existsSync(typesPath) ? typesPath : mod.typesFile;

  let resolvedCollections = [...mod.manifest.collections];
  if (
    snapshot &&
    typeof snapshot === "object" &&
    Array.isArray((snapshot as { collections?: unknown }).collections)
  ) {
    const fromSchema = (
      snapshot as { collections: Array<{ collection?: string; schema?: unknown }> }
    ).collections
      .filter((c) => c.schema != null && typeof c.collection === "string")
      .map((c) => c.collection as string);
    const set = new Set([...resolvedCollections, ...fromSchema]);
    resolvedCollections = [...set];
  }

  return {
    ...mod,
    snapshot,
    access,
    seed,
    libFile,
    typesFile,
    resolvedCollections,
  };
}

type SeedFileEntry = {
  id: string;
  filename_download: string;
  title?: string;
  type?: string;
  path?: string;
  data_base64?: string;
};

type SeedBundleJson = {
  files?: SeedFileEntry[];
  items?: Record<string, Record<string, unknown>[]>;
  [key: string]: unknown;
};

/**
 * Inline `files[].path` bytes (relative to module `services/`) as `data_base64`.
 * Used for module seeds and recipe overlays that reuse the same asset paths.
 */
export function inlineSeedFiles(
  servicesDir: string,
  seed: SeedBundleJson,
): SeedBundleJson {
  if (!seed.files?.length) return seed;
  const root = path.resolve(servicesDir);
  return {
    ...seed,
    files: seed.files.map((file) => {
      if (file.data_base64 || !file.path) return file;
      const abs = path.resolve(servicesDir, file.path);
      if (!abs.startsWith(root)) {
        throw new Error(`Seed file path escapes services/: ${file.path}`);
      }
      if (!fs.existsSync(abs)) {
        throw new Error(`Seed file not found: ${abs}`);
      }
      return {
        ...file,
        data_base64: fs.readFileSync(abs).toString("base64"),
      };
    }),
  };
}

/** Load seed.json and inline file bytes from `path` relative to services/. */
function loadSeedBundle(servicesDir: string, seedPath: string): unknown {
  if (!fs.existsSync(seedPath)) return undefined;
  const seed = JSON.parse(fs.readFileSync(seedPath, "utf8")) as SeedBundleJson;
  return inlineSeedFiles(servicesDir, seed);
}

function loadBlockDir(
  dir: string,
  framework: Framework,
  preferredUiKit?: UiKit,
): LoadedBlock {
  const manifest = BlockManifestSchema.parse(
    JSON.parse(fs.readFileSync(path.join(dir, "module.json"), "utf8")),
  );
  if (!manifest.frameworks.includes(framework)) {
    throw new Error(
      `Block "${manifest.id}" has no "${framework}" adapter. Available: ${manifest.frameworks.join(", ")}`,
    );
  }
  const uiKit = resolveUiKit(manifest.uiKits, preferredUiKit);
  const uiRoot = path.join(dir, "ui", uiKit, framework);
  const uiFiles: Array<{ abs: string; rel: string }> = [];
  if (!fs.existsSync(uiRoot)) {
    throw new Error(
      `Missing ui/${uiKit}/${framework} for block "${manifest.id}" at ${uiRoot}`,
    );
  }
  walkFiles(uiRoot, (abs) => {
    uiFiles.push({ abs, rel: path.relative(uiRoot, abs) });
  });
  return { manifest, dir, framework, uiKit, uiFiles };
}

function readJsonIfExists(file: string): unknown | undefined {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function walkFiles(dir: string, visit: (abs: string) => void): void {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const st = fs.statSync(abs);
    if (st.isDirectory()) walkFiles(abs, visit);
    else visit(abs);
  }
}

export type InstallPlan = {
  modules: string[];
  blocks: string[];
  /** registryDependency modules already in dkit.json — not re-installed. */
  skippedInstalled: string[];
};

/**
 * Build the install set for `dkit add <id>`.
 *
 * Dependency modules already listed in `installedModules` (dkit.json) are
 * skipped entirely — no schema, UI, routes, or path prompts. Re-install /
 * repair only via an explicit `dkit add <that-module>`.
 */
export function resolveInstallPlan(
  id: string,
  index: RegistryIndex,
  registryRoot: string,
  opts: {
    schemaOnly?: boolean;
    uiOnly?: boolean;
    withBlocks?: string[];
    templateOverrides?: TemplateOverrides;
    /** Module ids already recorded in dkit.json `modules`. */
    installedModules?: Iterable<string>;
  } = {},
): InstallPlan {
  const entry = index.items.find((i) => i.id === id);
  if (!entry) throw new Error(`Unknown item "${id}"`);

  const installed = new Set(opts.installedModules ?? []);
  const modules = new Set<string>();
  const blocks = new Set<string>();
  const skippedInstalled = new Set<string>();

  const takeModule = (moduleId: string) => {
    // Primary is always installed/refreshed when explicitly requested.
    if (moduleId === id) {
      modules.add(moduleId);
      return true;
    }
    if (installed.has(moduleId)) {
      skippedInstalled.add(moduleId);
      return false;
    }
    modules.add(moduleId);
    return true;
  };

  if (entry.type === "dkit:module") {
    // Always include the module itself so --ui-only still writes lib/types
    // while skipSchema in `add` omits Directus. Block-only --ui-only still
    // skips registryDependencies modules below (refresh UI without re-lib).
    modules.add(entry.id);
    if (!opts.uiOnly) {
      for (const dep of entry.registryDependencies ?? []) {
        const depEntry = index.items.find((i) => i.id === dep);
        if (depEntry?.type === "dkit:module") takeModule(dep);
        else if (depEntry?.type === "dkit:block" && !opts.schemaOnly) {
          blocks.add(dep);
        }
      }
    }
    if (!opts.schemaOnly) {
      const names = resolveDefaultBlocksFromTemplates(
        entry.id,
        index,
        registryRoot,
        opts.templateOverrides ?? {},
        opts.withBlocks,
      );
      for (const b of names) blocks.add(b);
    }
  } else {
    blocks.add(entry.id);
    for (const dep of entry.registryDependencies ?? []) {
      const depEntry = index.items.find((i) => i.id === dep);
      if (depEntry?.type === "dkit:module" && !opts.uiOnly) {
        takeModule(dep);
      } else if (depEntry?.type === "dkit:block") {
        blocks.add(dep);
      }
    }
  }

  // Walk module registryDependencies transitively (e.g. cart → products).
  for (const moduleId of [...modules]) {
    if (opts.uiOnly) break;
    const me = index.items.find((i) => i.id === moduleId);
    if (me?.type !== "dkit:module") continue;
    for (const dep of me.registryDependencies ?? []) {
      const depEntry = index.items.find((i) => i.id === dep);
      if (depEntry?.type === "dkit:module") takeModule(dep);
    }
  }

  // Also install default UI for dependency modules that are actually being installed.
  if (!opts.schemaOnly) {
    for (const moduleId of [...modules]) {
      if (moduleId === entry.id) continue;
      const names = resolveDefaultBlocksFromTemplates(
        moduleId,
        index,
        registryRoot,
        opts.templateOverrides ?? {},
        undefined,
      );
      for (const b of names) blocks.add(b);
    }
  }

  // Pull modules and nested blocks from each selected block (e.g. detail → carousels).
  let blockFrontier = [...blocks];
  while (blockFrontier.length) {
    const next: string[] = [];
    for (const b of blockFrontier) {
      const be = index.items.find((i) => i.id === b);
      for (const dep of be?.registryDependencies ?? []) {
        const depEntry = index.items.find((i) => i.id === dep);
        if (depEntry?.type === "dkit:module" && !opts.uiOnly) {
          takeModule(dep);
        } else if (
          depEntry?.type === "dkit:block" &&
          !opts.schemaOnly &&
          !blocks.has(dep)
        ) {
          blocks.add(dep);
          next.push(dep);
        }
      }
    }
    blockFrontier = next;
  }

  return {
    // Dependencies before dependents so schema relations resolve (cart → products).
    modules: sortModulesDepsFirst([...modules], index),
    blocks: [...blocks],
    skippedInstalled: [...skippedInstalled],
  };
}

/** Stable topo order: registryDependency modules first, then the rest. */
function sortModulesDepsFirst(
  moduleIds: string[],
  index: RegistryIndex,
): string[] {
  const set = new Set(moduleIds);
  const visiting = new Set<string>();
  const done = new Set<string>();
  const out: string[] = [];

  const visit = (id: string) => {
    if (done.has(id) || !set.has(id)) return;
    if (visiting.has(id)) return;
    visiting.add(id);
    const entry = index.items.find((i) => i.id === id);
    for (const dep of entry?.registryDependencies ?? []) {
      const depEntry = index.items.find((i) => i.id === dep);
      if (depEntry?.type === "dkit:module") visit(dep);
    }
    visiting.delete(id);
    done.add(id);
    out.push(id);
  };

  for (const id of moduleIds) visit(id);
  return out;
}

export type { RegistryItem };
