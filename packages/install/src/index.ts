/**
 * Shared recipe / module install core for CLI, www `/create`, and Railway.
 */
export {
  installRecipeProject,
  type InstallRecipeProjectOpts,
  type InstallRecipeProjectResult,
  type InstallRecipeProgress,
} from "./install-recipe-project.js";

export {
  installModulesBatch,
  type InstallBatchLog,
  type InstallModulesBatchOpts,
  type InstallModulesBatchResult,
} from "./lib/install-batch.js";

export {
  loadRecipe,
  loadRecipeSeedOverlays,
  expandRecipePlan,
  recipeSupportsMultilocale,
  type LoadedRecipe,
} from "./lib/recipes.js";

export { writeRecipeSite, type WriteRecipeSiteResult } from "./lib/write-recipe-site.js";
export { scaffoldFrameworkApp } from "./lib/scaffold.js";
export {
  ensureShadcnComponents,
  ensureShadcnInitialized,
  resolveShadcnPreset,
  DEFAULT_SHADCN_PRESET,
  SHADCN_PRESET_OPTIONS,
} from "./lib/shadcn.js";
export {
  reapplyShadcnPresetAfterSite,
  applyShadcnThemeTokens,
  fetchShadcnInit,
  resolveShadcnInitUrl,
  stripRecipeFontDisplayOverride,
  snapshotLayoutFonts,
  restoreLayoutFonts,
  snapshotShadcnThemeTokens,
} from "./lib/apply-shadcn-theme.js";
export {
  loadRegistryIndex,
  loadItem,
  type LoadedModule,
  type LoadedBlock,
} from "./lib/registry.js";
export {
  readProjectConfig,
  writeProjectConfig,
  writeClient,
  writeModuleLib,
  writeQueryHelpers,
  writePathHelpers,
} from "./lib/write-files.js";
export { writeLocaleBridge } from "./lib/write-locale.js";
export { writeDkitRuntimeConfig } from "./lib/write-config.js";
export { getDirectusCreds, upsertEnvLocal, readEnvLocal } from "./lib/env.js";
export { findProjectRoot, getBundledRegistryRoot } from "./lib/paths.js";
export { installDependency } from "./lib/install-dep.js";
export { normalizeBasePath } from "./lib/routes.js";
export { patchNextConfigForDirectus } from "./lib/patch-next-config.js";
export { ensureProseCssImport } from "./lib/write-prose.js";
export { ensureLayoutCssImport } from "./lib/write-layout.js";
export { writeSharedUi } from "./lib/write-shared-ui.js";
export { ensureLocaleRuntime } from "./lib/locale-setup.js";
export { fetchDirectusLanguageLocales } from "./lib/ensure-languages.js";
export {
  ensureCollectionHeadroom,
  plannedTablesForModules,
} from "./lib/directus-license.js";
export {
  detectPackageManager,
  type PackageManager,
  PUBLIC_FRAMEWORKS,
  assertPublicFramework,
} from "./lib/framework.js";
export {
  beginCliCommand,
  finishCliCommand,
  flushTelemetry,
  installTelemetryExitFlush,
  setTelemetryDisabled,
} from "./lib/telemetry.js";
