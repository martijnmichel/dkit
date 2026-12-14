import {
  applyModule,
  applyCollectionPrefixToAccess,
  applyCollectionPrefixToFlows,
  applyCollectionPrefixToRestSchema,
  applyCollectionPrefixToSeed,
  buildCollectionMap,
  createTokenClient,
  DIRECTUS_SERVER_TOKEN_ENV,
  isRestSchema,
  remapSeedTranslationLocales,
  type ModulePayload,
} from "@dkit/schema";
import type {
  DkitProjectConfig,
  Framework,
  RegistryIndex,
} from "@dkit/shared";
import { resolveProjectLocales } from "@dkit/shared";
import { getDirectusCreds, readEnvLocal, upsertEnvLocal } from "./env.js";
import { ensureLanguagesCollection } from "./ensure-languages.js";
import {
  inlineSeedFiles,
  loadItem,
  resolveModuleArtifacts,
  type LoadedBlock,
  type LoadedModule,
} from "./registry.js";
import {
  groupBlockIdsBySlot,
  isPagePrimarySlot,
  mergeBlockIds,
  pickDefaultSlotPrimary,
  type TemplateOverrides,
} from "./templates.js";
import { writeDkitRuntimeConfig } from "./write-config.js";
import {
  blockNeedsInfiniteList,
  writeBlockUi,
  writeClient,
  writeInfiniteList,
  writeModuleLib,
  writePathHelpers,
  writeProjectConfig,
  writeQueryHelpers,
} from "./write-files.js";
import { ensureShadcnComponents } from "./shadcn.js";
import { installDependency } from "./install-dep.js";
import { normalizeNavSeedItems } from "./nav-seed.js";
import {
  normalizeTranslationSeedItems,
  translatedFieldsFromSnapshot,
} from "./translation-seed.js";
import {
  routeTargetsFromBlocks,
  writeModuleCategoryRoute,
  writeModuleFormRoute,
  writeModuleIndexRoute,
  writeModuleSlugRoute,
} from "./write-routes.js";
import { writeLocaleBridge } from "./write-locale.js";
import { writeSharedProse } from "./write-prose.js";
import { writeSharedMinimal } from "./write-minimal.js";
import { writeSharedLayout } from "./write-layout.js";
import {
  applyPageBuilderCompanions,
  writePageBuilderPeers,
} from "./page-builder-companions.js";
import { writeProductsCartPeers } from "./products-cart-peers.js";
import { writeSiteShellPeerStubs } from "./write-ui-entry.js";
import { blockBelongsToModule } from "./block-paths.js";
import {
  ensureCollectionHeadroom,
  plannedTablesForModules,
  throwIfNoHeadroom,
} from "./directus-license.js";
import fs from "node:fs";
import path from "node:path";

export type InstallBatchLog = {
  step?: (msg: string) => void;
  info?: (msg: string) => void;
  warn?: (msg: string) => void;
};

export type InstallModulesBatchOpts = {
  projectRoot: string;
  config: DkitProjectConfig;
  plan: { modules: string[]; blocks: string[] };
  moduleBasePaths: Record<string, string>;
  collectionPrefix: string;
  framework: Framework;
  index: RegistryIndex;
  registryRoot: string;
  existingConfig?: DkitProjectConfig | null;
  templateOverridesByModule?: Record<string, TemplateOverrides>;
  /**
   * Per-module seed overlays (`recipes/<id>/seed/<moduleId>.json`).
   * Replaces that module’s default seed when installing.
   */
  seedOverlays?: Record<string, string> | null;
  /** @deprecated use seedOverlays.navigation */
  navigationSeedPath?: string | null;
  yes?: boolean;
  seed?: boolean;
  uiOnly?: boolean;
  schemaOnly?: boolean;
  force?: boolean;
  dryRun?: boolean;
  url?: string;
  token?: string;
  /** Directus 12+ license key (--directus-license-key / DKIT_DIRECTUS_LICENSE_KEY). */
  directusLicenseKey?: string | null;
  /** Offer “continue without multilocales” when over Core collection limit. */
  allowDisableMultilocale?: boolean;
  /** Prefer over `config.shadcnPreset` for this install’s first `shadcn init`. */
  shadcnPreset?: string | null;
  /** How to init when components.json is missing. */
  shadcnInitMode?: "preset" | "defaults" | "interactive";
  log?: InstallBatchLog;
};

export type InstallModulesBatchResult = {
  config: DkitProjectConfig;
  warnings: string[];
};

function logStep(log: InstallBatchLog | undefined, msg: string) {
  log?.step?.(msg);
}
function logInfo(log: InstallBatchLog | undefined, msg: string) {
  log?.info?.(msg);
}
function logWarn(log: InstallBatchLog | undefined, msg: string) {
  log?.warn?.(msg);
}

function resolveSlotPrimariesYes(opts: {
  moduleId: string;
  mergedBlocks: string[];
  index: RegistryIndex;
  registryRoot: string;
  existingSlots?: Record<string, string>;
  templateOverrides: TemplateOverrides;
}): Record<string, string> {
  const bySlot = groupBlockIdsBySlot(opts.mergedBlocks, opts.index);
  const next: Record<string, string> = { ...(opts.existingSlots ?? {}) };
  const slotOpts = {
    moduleId: opts.moduleId,
    index: opts.index,
    registryRoot: opts.registryRoot,
  };
  for (const [slot, candidates] of Object.entries(bySlot)) {
    if (!candidates.length) continue;
    if (!isPagePrimarySlot(slot, slotOpts)) continue;
    next[slot] = pickDefaultSlotPrimary(slot, candidates, {
      existing: next[slot],
      templateOverrides: opts.templateOverrides,
      moduleId: opts.moduleId,
      index: opts.index,
      registryRoot: opts.registryRoot,
    });
  }
  for (const slot of Object.keys(next)) {
    if (!bySlot[slot]?.length || !isPagePrimarySlot(slot, slotOpts)) {
      delete next[slot];
    }
  }
  return next;
}

/**
 * Apply schema + write UI/routes/config for a pre-resolved multi-module plan.
 * Throws on failure (caller handles UX / exit).
 */
export async function installModulesBatch(
  opts: InstallModulesBatchOpts,
): Promise<InstallModulesBatchResult> {
  const log = opts.log;
  const warnings: string[] = [];
  let config = { ...opts.config, collectionPrefix: opts.collectionPrefix };
  const projectLocales = resolveProjectLocales(config);
  const overwriteUi = Boolean(opts.force);
  const framework = opts.framework;

  const creds = getDirectusCreds(opts.projectRoot);
  const url = opts.url ?? creds.url;
  const token = opts.token ?? creds.token;

  const pendingBlocks: LoadedBlock[] = [];
  if (!opts.schemaOnly) {
    for (const blockId of opts.plan.blocks) {
      const loaded = await loadItem(
        blockId,
        config.registry,
        framework,
        config.uiAdapter,
        config,
      );
      if (loaded.kind === "block") pendingBlocks.push(loaded.item);
    }

    // Block npm deps (e.g. lucide-react) — not always pulled in by shadcn preset
    if (!opts.dryRun && pendingBlocks.length) {
      const npmDeps = new Set<string>();
      for (const block of pendingBlocks) {
        for (const dep of block.manifest.dependencies ?? []) {
          if (dep.trim()) npmDeps.add(dep.trim());
        }
      }
      for (const pkg of npmDeps) {
        const inst = installDependency(opts.projectRoot, pkg);
        if (inst.ok && !inst.skipped) {
          logStep(log, `installed ${pkg}`);
        } else if (!inst.ok) {
          throw new Error(
            `Could not install ${pkg} — run: ${inst.command || `pnpm add ${pkg}`}`,
          );
        }
      }
    }

    if (
      !opts.dryRun &&
      config.uiAdapter === "shadcn" &&
      pendingBlocks.some((b) => b.uiKit === "shadcn")
    ) {
      const needed = [
        ...new Set(
          pendingBlocks
            .filter((b) => b.uiKit === "shadcn")
            .flatMap((b) => b.manifest.shadcnComponents ?? []),
        ),
      ];
      if (needed.length) {
        const preset =
          opts.shadcnPreset?.trim() ||
          opts.config.shadcnPreset?.trim() ||
          undefined;
        const shadcn = ensureShadcnComponents(
          opts.projectRoot,
          framework,
          needed,
          (msg) => logStep(log, msg),
          {
            preset,
            initMode:
              opts.shadcnInitMode ??
              (preset ? "preset" : "defaults"),
          },
        );
        if (!shadcn.ok) {
          throw new Error(shadcn.error ?? "shadcn setup failed");
        }
      }
    }
  }

  const needsSchema = !opts.uiOnly && opts.plan.modules.length > 0;
  if (needsSchema && (!url || !token) && !opts.dryRun) {
    throw new Error(
      "Missing DIRECTUS_URL / DIRECTUS_TOKEN. Provide --url and --token, or finish Directus setup first.",
    );
  }

  const client = url && token ? createTokenClient(url, token) : null;
  const allLogicalCollections = new Set<string>();
  let languagesEnsured = false;

  const loadedModules: LoadedModule[] = [];
  for (const moduleId of opts.plan.modules) {
    const loaded = await loadItem(
      moduleId,
      config.registry,
      framework,
      undefined,
      config,
    );
    if (loaded.kind === "module") loadedModules.push(loaded.item);
  }

  if (needsSchema && client && url && !opts.dryRun) {
    const planned = plannedTablesForModules(
      loadedModules,
      config,
      opts.collectionPrefix,
    );
    const licenseResult = await ensureCollectionHeadroom({
      client,
      url,
      plannedTables: planned,
      yes: opts.yes,
      licenseKey: opts.directusLicenseKey,
      allowDisableMultilocale:
        opts.allowDisableMultilocale !== false && Boolean(config.multilocale),
      log: {
        step: (m) => logStep(log, m),
        info: (m) => logInfo(log, m),
        warn: (m) => logWarn(log, m),
      },
    });
    if (licenseResult.disableMultilocale) {
      config = { ...config, multilocale: false };
      logWarn(
        log,
        "Continuing without multilocales to fit Directus Core collection limit.",
      );
    } else if (!licenseResult.ok) {
      throwIfNoHeadroom(licenseResult.headroom);
    }
  }

  for (const rawMod of loadedModules) {
    const installedForCompanions = new Set([
      ...Object.keys(opts.existingConfig?.modules ?? {}),
      ...opts.plan.modules,
    ]);
    const { module: companionMod, unlocked } = applyPageBuilderCompanions(
      rawMod,
      installedForCompanions,
    );
    if (unlocked.length) {
      logStep(
        log,
        `page-builder companions unlocked: ${unlocked.join(", ")}`,
      );
    }

    const moduleId = companionMod.manifest.id;
    let mod = resolveModuleArtifacts(companionMod, config);
    // Recipe seed overlay: recipes/<id>/seed/<moduleId>.json
    const overlayPath =
      opts.seedOverlays?.[moduleId] ??
      (moduleId === "navigation" ? opts.navigationSeedPath : null);
    if (overlayPath && fs.existsSync(overlayPath)) {
      const overlayRaw = JSON.parse(
        fs.readFileSync(overlayPath, "utf8"),
      ) as Parameters<typeof inlineSeedFiles>[1];
      // Resolve asset paths against the module’s services/ (overlays reuse those files)
      const overlay = inlineSeedFiles(
        path.join(mod.dir, "services"),
        overlayRaw,
      );
      if (moduleId === "navigation" && overlay.items) {
        const items = normalizeNavSeedItems(overlay.items, {
          multilocale: Boolean(config.multilocale),
          defaultLocale: config.defaultLocale ?? "en-US",
        });
        mod = {
          ...mod,
          seed: {
            ...(typeof mod.seed === "object" && mod.seed ? mod.seed : {}),
            ...overlay,
            items,
          },
        };
      } else {
        mod = { ...mod, seed: overlay };
      }
      logStep(log, `using recipe seed overlay for ${moduleId}`);
    }

    for (const c of mod.resolvedCollections ?? mod.manifest.collections) {
      allLogicalCollections.add(c);
    }

    if (!opts.uiOnly && client && url) {
      if (config.multilocale && !languagesEnsured) {
        await ensureLanguagesCollection(client, url, {
          dryRun: opts.dryRun,
          seed: opts.seed,
          yes: opts.yes,
          onLog: (m) => logStep(log, m),
          config,
          locales: projectLocales,
        });
        languagesEnsured = true;
        allLogicalCollections.add("languages");
      }

      let snapshot = mod.snapshot as ModulePayload["snapshot"];
      let access = mod.access as ModulePayload["access"];
      let flows = mod.flows as ModulePayload["flows"];
      let seed = mod.seed as ModulePayload["seed"];

      if (snapshot && isRestSchema(snapshot)) {
        snapshot = applyCollectionPrefixToRestSchema(
          snapshot,
          opts.collectionPrefix,
        );
      }
      if (access) {
        access = applyCollectionPrefixToAccess(access, opts.collectionPrefix);
      }
      if (flows) {
        flows = applyCollectionPrefixToFlows(flows, opts.collectionPrefix);
      }
      if (seed) {
        let nextSeed = seed;
        // Flat seeds (module + recipe overlay); multilocales schemas need
        // translations[]. Derive fields from this module's (unprefixed) snapshot.
        const fieldsByCollection = translatedFieldsFromSnapshot(mod.snapshot);
        if (
          nextSeed.items &&
          Object.keys(fieldsByCollection).length > 0
        ) {
          nextSeed = {
            ...nextSeed,
            items: normalizeTranslationSeedItems(nextSeed.items, {
              fieldsByCollection,
              multilocale: Boolean(config.multilocale),
              defaultLocale: config.defaultLocale ?? "en-US",
            }),
          };
        }
        if (config.multilocale) {
          nextSeed = remapSeedTranslationLocales(
            nextSeed,
            config.defaultLocale ?? "en-US",
          );
        }
        seed = applyCollectionPrefixToSeed(nextSeed, opts.collectionPrefix);
      }

      const logicalCollections =
        mod.resolvedCollections ?? mod.manifest.collections;
      const payload: ModulePayload = {
        snapshot,
        access,
        flows,
        seed,
        collections: logicalCollections.map(
          (c) => buildCollectionMap([c], opts.collectionPrefix)[c]!,
        ),
      };

      const result = await applyModule(client, url, payload, {
        dryRun: opts.dryRun,
        seed: opts.seed,
        confirmReducedSafety: opts.yes,
        existingServerToken:
          readEnvLocal(opts.projectRoot)[DIRECTUS_SERVER_TOKEN_ENV],
        onLog: (m) => logStep(log, m),
      });
      if (opts.dryRun) {
        for (const line of result.dryRunPlan) logInfo(log, line);
      }
      for (const w of result.warnings) {
        warnings.push(w);
        logWarn(log, w);
      }
      if (!opts.dryRun && result.serverToken) {
        upsertEnvLocal(opts.projectRoot, {
          [DIRECTUS_SERVER_TOKEN_ENV]: result.serverToken,
        });
        logStep(
          log,
          `Wrote ${DIRECTUS_SERVER_TOKEN_ENV} to .env.local (dkit Server role)`,
        );
      }
    }

    if (!opts.dryRun) {
      const libs = writeModuleLib(opts.projectRoot, config, mod);
      for (const t of libs) logStep(log, `wrote ${t}`);
    }

    // Persist basePath early
    const basePath =
      opts.moduleBasePaths[moduleId] ??
      mod.manifest.defaultBasePath ??
      config.modules?.[moduleId]?.basePath;
    if (basePath) {
      config = {
        ...config,
        modules: {
          ...config.modules,
          [moduleId]: {
            ...config.modules?.[moduleId],
            basePath,
          },
        },
      };
    }
  }

  if (!opts.schemaOnly) {
    if (!opts.dryRun && pendingBlocks.length) {
      const prose = writeSharedProse(opts.projectRoot, true);
      if (prose.written) logStep(log, `wrote ${prose.written}`);
      const layout = writeSharedLayout(opts.projectRoot, true);
      if (layout.written) logStep(log, `wrote ${layout.written}`);
      const minimal = writeSharedMinimal(opts.projectRoot, true);
      if (minimal.written) logStep(log, `wrote ${minimal.written}`);
      if (pendingBlocks.some((b) => blockNeedsInfiniteList(b.manifest.id))) {
        logStep(
          log,
          `wrote ${writeInfiniteList(opts.projectRoot, config)}`,
        );
      }
      for (const block of pendingBlocks) {
        const { written, skipped } = writeBlockUi(
          opts.projectRoot,
          config,
          block,
          overwriteUi,
        );
        for (const f of written) logStep(log, `wrote ${f}`);
        for (const f of skipped) logInfo(log, `skipped ${f}`);
      }
    }

    for (const moduleId of opts.plan.modules) {
      const forModule = opts.plan.blocks.filter((b) => {
        const be = opts.index.items.find((i) => i.id === b);
        return be ? blockBelongsToModule(be, moduleId) : false;
      });
      const mergedBlocks = mergeBlockIds(
        config.modules?.[moduleId]?.blocks,
        forModule,
      );
      const slots = resolveSlotPrimariesYes({
        moduleId,
        mergedBlocks,
        index: opts.index,
        registryRoot: opts.registryRoot,
        existingSlots: config.modules?.[moduleId]?.slots,
        templateOverrides: opts.templateOverridesByModule?.[moduleId] ?? {},
      });
      config = {
        ...config,
        modules: {
          ...config.modules,
          [moduleId]: {
            ...config.modules?.[moduleId],
            blocks: mergedBlocks,
            slots,
            basePath:
              opts.moduleBasePaths[moduleId] ??
              config.modules?.[moduleId]?.basePath,
          },
        },
      };
    }

    if (!opts.dryRun && pendingBlocks.length) {
      for (const moduleId of opts.plan.modules) {
        const recorded = config.modules?.[moduleId]?.blocks ?? [];
        const routeBlocks: LoadedBlock[] = [];
        for (const blockId of recorded) {
          const fromPending = pendingBlocks.find(
            (b) => b.manifest.id === blockId,
          );
          if (fromPending) routeBlocks.push(fromPending);
        }
        if (!routeBlocks.length) continue;
        const basePath =
          opts.moduleBasePaths[moduleId] ??
          config.modules?.[moduleId]?.basePath;
        if (!basePath) continue;
        const routeTargets = routeTargetsFromBlocks(routeBlocks, {
          componentsAlias: config.aliases.components,
          moduleId,
          framework,
          slotPrimaries: config.modules?.[moduleId]?.slots,
        });
        if (routeTargets.index) {
          const r = writeModuleIndexRoute(
            opts.projectRoot,
            config,
            moduleId,
            basePath,
            overwriteUi,
            routeTargets.index,
          );
          if (r.written) logStep(log, `wrote ${r.written}`);
          if (moduleId === "products") {
            const cat = writeModuleCategoryRoute(
              opts.projectRoot,
              config,
              moduleId,
              basePath,
              overwriteUi,
              routeTargets.index,
            );
            if (cat.written) logStep(log, `wrote ${cat.written}`);
          }
        }
        if (routeTargets.slug) {
          const r = writeModuleSlugRoute(
            opts.projectRoot,
            config,
            moduleId,
            basePath,
            overwriteUi,
            routeTargets.slug,
          );
          if (r.written) logStep(log, `wrote ${r.written}`);
        }
        // Form-only modules claim basePath via `static`. When a list `index`
        // also exists (e.g. careers), keep the list — form UI is embedded in detail.
        if (routeTargets.static && !routeTargets.index) {
          const r = writeModuleFormRoute(
            opts.projectRoot,
            config,
            moduleId,
            basePath,
            overwriteUi,
            routeTargets.static,
          );
          if (r.written) logStep(log, `wrote ${r.written}`);
        }
      }
    }
  }

  if (!opts.dryRun) {
    if (config.multilocale) {
      allLogicalCollections.add("languages");
      if (config.localeFolder === undefined) {
        config = { ...config, localeFolder: "[locale]" };
      }
    }
    const collectionMap = {
      ...(config.collections ?? {}),
      ...buildCollectionMap([...allLogicalCollections], opts.collectionPrefix),
    };
    config = { ...config, collections: collectionMap };
    writeDkitRuntimeConfig(opts.projectRoot, config, collectionMap);
    writeClient(opts.projectRoot, config, collectionMap);
    writeQueryHelpers(opts.projectRoot, config);
    writePathHelpers(opts.projectRoot, config);
    writeLocaleBridge(opts.projectRoot, config);
    writePageBuilderPeers(opts.projectRoot, config);
    writeProductsCartPeers(opts.projectRoot, config);
    writeSiteShellPeerStubs(opts.projectRoot, config);
    writeProjectConfig(opts.projectRoot, config);
    logStep(log, "updated dkit.json + lib/dkit config");
  }

  return { config, warnings };
}
