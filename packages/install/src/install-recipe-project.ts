import fs from "node:fs";
import path from "node:path";
import { createTokenClient } from "@dkit/schema";
import {
  DkitProjectConfigSchema,
  normalizeCollectionPrefix,
  type LocaleAdapter,
  type UiAdapter,
} from "@dkit/shared";
import {
  ensureCollectionHeadroom,
  plannedTablesForModules,
} from "./lib/directus-license.js";
import { upsertEnvLocal } from "./lib/env.js";
import { fetchDirectusLanguageLocales } from "./lib/ensure-languages.js";
import {
  detectPackageManager,
  type PackageManager,
} from "./lib/framework.js";
import {
  installModulesBatch,
  type InstallBatchLog,
} from "./lib/install-batch.js";
import { installDependency } from "./lib/install-dep.js";
import { ensureLocaleRuntime } from "./lib/locale-setup.js";
import { patchNextConfigForDirectus } from "./lib/patch-next-config.js";
import {
  expandRecipePlan,
  loadRecipe,
  recipeSupportsMultilocale,
} from "./lib/recipes.js";
import {
  loadItem,
  loadRegistryIndex,
  type LoadedModule,
} from "./lib/registry.js";
import { normalizeBasePath } from "./lib/routes.js";
import {
  ensurePnpmEslintPeerRules,
  scaffoldFrameworkApp,
} from "./lib/scaffold.js";
import {
  reapplyShadcnPresetAfterSite,
  snapshotShadcnThemeTokens,
  snapshotLayoutFonts,
  restoreLayoutFonts,
  applyShadcnThemeTokens,
  stripRecipeFontDisplayOverride,
} from "./lib/apply-shadcn-theme.js";
import { DEFAULT_SHADCN_PRESET } from "./lib/shadcn.js";
import { writeDkitRuntimeConfig } from "./lib/write-config.js";
import {
  readProjectConfig,
  writeClient,
  writePathHelpers,
  writeProjectConfig,
  writeQueryHelpers,
} from "./lib/write-files.js";
import { ensureLayoutCssImport } from "./lib/write-layout.js";
import { writeLocaleBridge } from "./lib/write-locale.js";
import { ensureProseCssImport } from "./lib/write-prose.js";
import { writeRecipeSite } from "./lib/write-recipe-site.js";
import { writeSharedUi } from "./lib/write-shared-ui.js";

export type InstallRecipeProgress = {
  step: string;
  message: string;
};

export type InstallRecipeProjectOpts = {
  projectRoot: string;
  recipeId: string;
  /** Live Directus URL (required unless uiOnly). */
  url?: string;
  token?: string;
  /**
   * Named style, opaque create code, or init URL for `shadcn init --preset`
   * and post-site Theme Token re-apply. Omit for interactive / defaults-only.
   */
  preset?: string | null;
  /**
   * How to run first `shadcn init` when components.json is missing.
   * Defaults: `preset` when `preset` is set, else `defaults`.
   */
  shadcnInitMode?: "preset" | "defaults" | "interactive";
  multilocales?: boolean;
  locales?: string[];
  defaultLocale?: string;
  collectionPrefix?: string;
  seed?: boolean;
  force?: boolean;
  /**
   * When true (default if no package.json), run create-next-app.
   * CLI may set false after scaffolding itself — prefer letting this own it.
   */
  scaffold?: boolean;
  packageManager?: PackageManager;
  directusLicenseKey?: string;
  /** Frontend only — skip Directus schema (recipePending). */
  uiOnly?: boolean;
  registry?: string;
  onProgress?: (event: InstallRecipeProgress) => void;
};

export type InstallRecipeProjectResult = {
  projectRoot: string;
  recipeId: string;
  deferredSchema: boolean;
  multilocale: boolean;
  /** Resolved preset used for init/reapply (may be DEFAULT after --defaults). */
  preset: string | undefined;
};

function report(
  opts: InstallRecipeProjectOpts,
  step: string,
  message: string,
) {
  opts.onProgress?.({ step, message });
}

function batchLog(opts: InstallRecipeProjectOpts): InstallBatchLog {
  return {
    step: (m) => report(opts, "modules", m),
    info: (m) => report(opts, "modules", m),
    warn: (m) => report(opts, "modules", m),
  };
}

/**
 * Shared recipe install used by CLI `dkit create`, www `/create`, and Railway.
 * Assumes Directus host is already decided; wires Next + schema/UI/site.
 */
export async function installRecipeProject(
  opts: InstallRecipeProjectOpts,
): Promise<InstallRecipeProjectResult> {
  const projectRoot = path.resolve(opts.projectRoot);
  const recipeId = opts.recipeId.trim();
  if (!recipeId) throw new Error("recipeId is required");

  const presetFlag = opts.preset?.trim() || "";
  const shadcnInitMode =
    opts.shadcnInitMode ??
    (presetFlag ? "preset" : "defaults");
  /** Stored / reapplied preset — defaults mode uses nova Theme Tokens. */
  const preset =
    presetFlag ||
    (shadcnInitMode === "defaults" ? DEFAULT_SHADCN_PRESET : undefined);
  const collectionPrefix = normalizeCollectionPrefix(
    opts.collectionPrefix ?? "dkit_",
  );
  const seed = opts.seed !== false;
  const force = opts.force !== false;

  let multilocale = Boolean(opts.multilocales);
  let defaultLocale = opts.defaultLocale?.trim() || "en";
  let locales = opts.locales?.length ? [...opts.locales] : ["en"];
  let localeAdapter: LocaleAdapter = multilocale ? "next-intl" : "none";
  let scaffoldLocale = multilocale;

  fs.mkdirSync(projectRoot, { recursive: true });

  const hasPackageJson = fs.existsSync(path.join(projectRoot, "package.json"));
  const shouldScaffold =
    opts.scaffold !== undefined ? opts.scaffold : !hasPackageJson;

  if (shouldScaffold) {
    report(opts, "scaffold", "Creating Next.js app…");
    const pm =
      opts.packageManager ?? detectPackageManager(path.dirname(projectRoot));
    const scaffold = scaffoldFrameworkApp(projectRoot, "next", pm);
    if (!scaffold.ok) {
      throw new Error(scaffold.error ?? "create-next-app failed");
    }
    if (patchNextConfigForDirectus(projectRoot)) {
      report(opts, "scaffold", "next.config: disabled cacheComponents for Directus");
    }
    report(opts, "scaffold", "Next.js project created");
  } else {
    // Already scaffolded (e.g. create ran create-next-app first) — still mute
    // ESLint 10 peer WARNs before pnpm add / shadcn.
    ensurePnpmEslintPeerRules(projectRoot);
  }

  const configStub = DkitProjectConfigSchema.parse({
    framework: "next",
    uiAdapter: "shadcn" as UiAdapter,
    ...(preset ? { shadcnPreset: preset } : {}),
    collectionPrefix,
    multilocale,
    defaultLocale,
    localeAdapter,
    ...(multilocale ? { localeFolder: "[locale]", locales } : {}),
    recipe: recipeId,
  });

  report(opts, "recipe", `Loading recipe "${recipeId}"…`);
  const recipe = await loadRecipe(recipeId, opts.registry, configStub);
  if (multilocale && !recipeSupportsMultilocale(recipe.manifest)) {
    throw new Error(
      `Recipe "${recipeId}" does not support multilocales`,
    );
  }
  if (multilocale) {
    for (const spec of recipe.manifest.modules) {
      const loaded = await loadItem(
        spec.id,
        opts.registry,
        "next",
        undefined,
        configStub,
      );
      if (
        loaded.kind === "module" &&
        loaded.item.manifest.multilocale?.supported === false
      ) {
        throw new Error(
          `Module "${spec.id}" does not support multilocales; cannot enable for this recipe.`,
        );
      }
    }
  }

  const { index, root: registryRoot } = await loadRegistryIndex(opts.registry);

  const url = opts.url?.trim();
  const token = opts.token?.trim();
  const deferSchema = Boolean(opts.uiOnly) || !url || !token;

  if (!deferSchema && url && token) {
    if (multilocale) {
      report(opts, "directus", "Checking Directus languages…");
      const fromDirectus = await fetchDirectusLanguageLocales(
        createTokenClient(url, token),
      );
      if (fromDirectus?.length) {
        report(
          opts,
          "directus",
          `Found languages in Directus: ${fromDirectus.join(", ")}`,
        );
      }
    }

    const recipeMods: LoadedModule[] = [];
    for (const spec of recipe.manifest.modules) {
      const loaded = await loadItem(
        spec.id,
        registryRoot,
        "next",
        undefined,
        configStub,
      );
      if (loaded.kind === "module") recipeMods.push(loaded.item);
    }
    const planned = plannedTablesForModules(
      recipeMods,
      configStub,
      collectionPrefix,
    );
    const headroom = await ensureCollectionHeadroom({
      client: createTokenClient(url, token),
      url,
      plannedTables: planned,
      yes: true,
      licenseKey: opts.directusLicenseKey,
      allowDisableMultilocale: multilocale,
      log: batchLog(opts),
    });
    if (headroom.disableMultilocale) {
      multilocale = false;
      localeAdapter = "none";
      scaffoldLocale = false;
      report(
        opts,
        "directus",
        "Continuing without multilocales to fit Directus Core collection limit.",
      );
    } else if (!headroom.ok) {
      throw new Error(
        headroom.headroom
          ? `Directus collections limit: need ${headroom.headroom.needed} new → ${headroom.headroom.projected}/${headroom.headroom.limit ?? 25}. Pass a Directus license key.`
          : "Directus collections limit exceeded.",
      );
    }
  }

  report(opts, "deps", "Installing @directus/sdk…");
  const sdkInstall = installDependency(projectRoot, "@directus/sdk");
  if (!sdkInstall.ok) {
    report(
      opts,
      "deps",
      `Could not install @directus/sdk — run: ${sdkInstall.command || "pnpm add @directus/sdk"}`,
    );
  }

  const priorConfig = readProjectConfig(projectRoot);
  let config = DkitProjectConfigSchema.parse({
    framework: "next",
    uiAdapter: "shadcn" as UiAdapter,
    ...(preset ? { shadcnPreset: preset } : {}),
    collectionPrefix,
    multilocale,
    defaultLocale,
    localeAdapter,
    ...(multilocale ? { localeFolder: "[locale]", locales } : {}),
    recipe: recipeId,
    // Keep Railway host pointers written by setupDirectus before install
    ...(priorConfig?.host ? { host: priorConfig.host } : {}),
    ...(priorConfig?.licenseKey
      ? { licenseKey: priorConfig.licenseKey }
      : {}),
  });

  if (url && token) {
    upsertEnvLocal(projectRoot, {
      DIRECTUS_URL: url,
      DIRECTUS_TOKEN: token,
      NEXT_PUBLIC_DIRECTUS_URL: url,
    });
  }

  report(opts, "config", "Writing dkit.json + lib/dkit helpers…");
  writeProjectConfig(projectRoot, config);
  writeDkitRuntimeConfig(projectRoot, config, {});
  writeClient(projectRoot, config, {});
  writeQueryHelpers(projectRoot, config);
  writePathHelpers(projectRoot, config);
  writeLocaleBridge(projectRoot, config);
  if (scaffoldLocale) {
    const runtime = ensureLocaleRuntime(projectRoot, {
      adapter: "next-intl",
      defaultLocale,
      locales,
      scaffold: true,
    });
    for (const n of runtime.notes) report(opts, "config", n);
  }
  if (multilocale && localeAdapter === "next-intl") {
    writeSharedUi(projectRoot, "locale-switcher", config);
  }

  const expanded = expandRecipePlan(recipe.manifest, index, registryRoot);
  const moduleBasePaths = { ...expanded.moduleBasePaths };
  const npmDeps = new Set<string>();
  for (const moduleId of expanded.modules) {
    const loaded = await loadItem(
      moduleId,
      registryRoot,
      "next",
      undefined,
      config,
    );
    if (loaded.kind !== "module") continue;
    for (const dep of loaded.item.manifest.dependencies ?? []) {
      npmDeps.add(dep);
    }
    if (moduleBasePaths[moduleId]) {
      moduleBasePaths[moduleId] = normalizeBasePath(moduleBasePaths[moduleId]!);
      continue;
    }
    if (loaded.item.manifest.defaultBasePath) {
      moduleBasePaths[moduleId] = normalizeBasePath(
        loaded.item.manifest.defaultBasePath,
      );
    }
  }
  for (const pkg of npmDeps) {
    const inst = installDependency(projectRoot, pkg);
    if (inst.ok && !inst.skipped) {
      report(opts, "deps", `installed ${pkg}`);
    } else if (!inst.ok) {
      report(
        opts,
        "deps",
        `Could not install ${pkg} — run: ${inst.command || `pnpm add ${pkg}`}`,
      );
    }
  }

  report(
    opts,
    "modules",
    deferSchema
      ? "Installing recipe UI (schema deferred)…"
      : "Installing recipe modules into Directus + project…",
  );

  if (deferSchema) {
    await installModulesBatch({
      projectRoot,
      config,
      plan: {
        modules: expanded.modules,
        blocks: expanded.blocks,
      },
      moduleBasePaths,
      collectionPrefix,
      framework: "next",
      index,
      registryRoot,
      templateOverridesByModule: expanded.templateOverridesByModule,
      seedOverlays: recipe.seedOverlays,
      yes: true,
      seed: false,
      uiOnly: true,
      force: true,
      shadcnPreset: preset,
      shadcnInitMode,
      log: batchLog(opts),
    });
    config = {
      ...readProjectConfig(projectRoot)!,
      recipePending: { id: recipeId, seed },
      recipe: recipeId,
      ...(preset ? { shadcnPreset: preset } : {}),
    };
    writeProjectConfig(projectRoot, config);
  } else {
    const batch = await installModulesBatch({
      projectRoot,
      config,
      plan: {
        modules: expanded.modules,
        blocks: expanded.blocks,
      },
      moduleBasePaths,
      collectionPrefix,
      framework: "next",
      index,
      registryRoot,
      templateOverridesByModule: expanded.templateOverridesByModule,
      seedOverlays: recipe.seedOverlays,
      shadcnPreset: preset,
      shadcnInitMode,
      yes: true,
      seed,
      force,
      url: url!,
      token: token!,
      directusLicenseKey: opts.directusLicenseKey,
      allowDisableMultilocale: false,
      log: batchLog(opts),
    });
    config = {
      ...batch.config,
      recipe: recipeId,
      recipePending: undefined,
    };
    writeProjectConfig(projectRoot, config);
  }

  // Interactive shadcn left Theme Tokens + fonts — snapshot before recipe wipe.
  const themeSnap =
    shadcnInitMode === "interactive"
      ? snapshotShadcnThemeTokens(projectRoot)
      : null;
  const fontSnap =
    shadcnInitMode === "interactive"
      ? snapshotLayoutFonts(projectRoot)
      : null;

  report(opts, "site", "Writing recipe site pages…");
  const site = writeRecipeSite(projectRoot, recipe.dir, {
    force,
    localeFolder: multilocale
      ? (config.localeFolder ?? "[locale]")
      : undefined,
  });
  for (const f of site.written) report(opts, "site", `wrote ${f}`);
  for (const f of site.skipped) report(opts, "site", `skipped ${f}`);

  // Restore Theme Tokens + fonts wiped by recipe globals/layout.
  if (preset) {
    const theme = await reapplyShadcnPresetAfterSite({
      projectRoot,
      framework: "next",
      preset,
      log: (m) => report(opts, "site", m),
    });
    if (!theme.ok) {
      report(
        opts,
        "site",
        `Warning: could not re-apply shadcn Theme Tokens (${theme.error})`,
      );
    }
  } else if (themeSnap || fontSnap) {
    if (themeSnap) {
      const tokens = applyShadcnThemeTokens(projectRoot, themeSnap);
      if (tokens.patched) {
        report(opts, "site", `Restored shadcn Theme Tokens → ${tokens.patched}`);
      }
    }
    if (fontSnap) {
      const fonts = restoreLayoutFonts(projectRoot, fontSnap);
      if (fonts.patched) {
        report(opts, "site", `Restored shadcn fonts → ${fonts.patched}`);
      }
      stripRecipeFontDisplayOverride(projectRoot);
    }
  }

  const proseImport = ensureProseCssImport(projectRoot);
  if (proseImport.patched) {
    report(opts, "site", `imported prose.css in ${proseImport.patched}`);
  }
  const layoutImport = ensureLayoutCssImport(projectRoot);
  if (layoutImport.patched) {
    report(opts, "site", `imported layout.css in ${layoutImport.patched}`);
  }

  const schemaDts = installDependency(projectRoot, "schema-dts", { dev: true });
  if (schemaDts.ok && !schemaDts.skipped) {
    report(opts, "deps", "installed schema-dts (dev)");
  }

  report(
    opts,
    "done",
    deferSchema
      ? `Recipe "${recipeId}" UI installed (schema pending)`
      : `Recipe "${recipeId}" installed`,
  );

  return {
    projectRoot,
    recipeId,
    deferredSchema: deferSchema,
    multilocale,
    preset,
  };
}
