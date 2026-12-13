import { Command } from "commander";
import * as p from "@clack/prompts";
import pc from "picocolors";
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
import {
  DkitProjectConfigSchema,
  normalizeCollectionPrefix,
  resolveProjectLocales,
  type Framework,
} from "@dkit/shared";
import { findProjectRoot } from "@dkit/install/lib/paths.js";
import { getDirectusCreds, readEnvLocal, upsertEnvLocal } from "@dkit/install/lib/env.js";
import {
  assertPublicFramework,
  detectFramework,
} from "@dkit/install/lib/framework.js";
import { ensureLanguagesCollection } from "@dkit/install/lib/ensure-languages.js";
import {
  loadItem,
  loadRegistryIndex,
  resolveInstallPlan,
  resolveModuleArtifacts,
  type LoadedBlock,
} from "@dkit/install/lib/registry.js";
import { writeLocaleBridge } from "@dkit/install/lib/write-locale.js";
import { multiselect } from "@dkit/install/lib/multiselect.js";
import {
  groupBlockIdsBySlot,
  isPagePrimarySlot,
  listModuleUiOptions,
  mergeBlockIds,
  parseTemplateFlag,
  pickDefaultSlotPrimary,
} from "@dkit/install/lib/templates.js";
import {
  normalizeBasePath,
  routeConflictPaths,
  suggestAlternateBasePath,
} from "@dkit/install/lib/routes.js";
import { writeDkitRuntimeConfig } from "@dkit/install/lib/write-config.js";
import {
  blockNeedsInfiniteList,
  listBlockUiConflicts,
  readProjectConfig,
  writeBlockUi,
  writeClient,
  writeInfiniteList,
  writeModuleLib,
  writePathHelpers,
  writeProjectConfig,
  writeQueryHelpers,
} from "@dkit/install/lib/write-files.js";
import { ensureShadcnComponents } from "@dkit/install/lib/shadcn.js";
import {
  blockIdsWithRoutes,
  joinModulePath,
  routeExportsFromBlocks,
  routeTargetsFromBlocks,
  writeModuleCategoryRoute,
  writeModuleFormRoute,
  writeModuleIndexRoute,
  writeModuleSlugRoute,
} from "@dkit/install/lib/write-routes.js";
import { DKIT_PROSE_REL, writeSharedProse } from "@dkit/install/lib/write-prose.js";
import { DKIT_LAYOUT_REL, writeSharedLayout } from "@dkit/install/lib/write-layout.js";
import {
  DKIT_MINIMAL_REL,
  writeSharedMinimal,
} from "@dkit/install/lib/write-minimal.js";
import {
  applyPageBuilderCompanions,
  writePageBuilderPeers,
} from "@dkit/install/lib/page-builder-companions.js";
import { writeProductsCartPeers } from "@dkit/install/lib/products-cart-peers.js";
import { writeSiteShellPeerStubs } from "@dkit/install/lib/write-ui-entry.js";
import { blockBelongsToModule } from "@dkit/install/lib/block-paths.js";
import { formatCollectionHeadroomError } from "@dkit/schema";
import {
  ensureCollectionHeadroom,
  plannedTablesForModules,
} from "@dkit/install/lib/directus-license.js";
import {
  ensurePremiumAccess,
  ensurePremiumAccessForIds,
} from "@dkit/install/lib/premium-fetch.js";

function cancelIf<T>(value: T | symbol): asserts value is T {
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(0);
  }
}

export function addCommand(): Command {
  return new Command("add")
    .description(
      "Add a module and/or a single UI component from the registry",
    )
    .argument(
      "<id>",
      "module or component id (e.g. blog, blog-list-cards)",
    )
    .option("--schema-only", "Apply Directus layers only (no UI)")
    .option("--ui-only", "Copy UI only (skip schema if possible)")
    .option(
      "--with <blocks>",
      "Comma-separated component ids (skips interactive select)",
    )
    .option(
      "--template <slots>",
      "Override slots: list=blog-list-cards (UI kit comes from dkit.json uiAdapter)",
    )
    .option("--path <basePath>", "Prefill route base path (still prompted unless --yes)")
    .option(
      "--prefix <prefix>",
      "Prefill collection prefix (default dkit_; empty string = none)",
    )
    .option(
      "--seed",
      "Import seed data when present (create-or-update by id; safe to re-run)",
    )
    .option("--dry-run", "Print plan without applying")
    .option("--force", "Overwrite existing UI files")
    .option(
      "--yes",
      "Non-interactive: use defaults / flags; also confirms Directus < 12.2 apply",
    )
    .option("--framework <name>", "UI framework adapter (next); default: dkit.json or auto-detect")
    .option(
      "--directus-license-key <key>",
      "Directus 12+ license key when Core collection limit is too low (or set DKIT_DIRECTUS_LICENSE_KEY)",
    )
    .action(
      async (
        id: string,
        opts: {
          schemaOnly?: boolean;
          uiOnly?: boolean;
          with?: string;
          template?: string;
          path?: string;
          prefix?: string;
          seed?: boolean;
          dryRun?: boolean;
          force?: boolean;
          yes?: boolean;
          framework?: string;
          directusLicenseKey?: string;
        },
      ) => {
        p.intro(pc.bgCyan(pc.black(" dkit add ")));
        const projectRoot = findProjectRoot();
        const existingConfig = readProjectConfig(projectRoot);
        const detected = detectFramework(projectRoot).framework;
        const framework = (opts.framework ??
          existingConfig?.framework ??
          detected ??
          "next") as Framework;
        try {
          assertPublicFramework(framework);
        } catch (e) {
          p.cancel(e instanceof Error ? e.message : String(e));
          process.exit(1);
        }
        if (!opts.framework && !existingConfig?.framework && detected) {
          p.log.step(`Detected framework: ${framework}`);
        }

        let config = DkitProjectConfigSchema.parse({
          ...(existingConfig ?? {}),
          framework,
        });

        // Persist resolved locales when missing (fallback = [defaultLocale]).
        const projectLocales = resolveProjectLocales(config);
        if (config.multilocale && !config.locales?.length) {
          config = { ...config, locales: projectLocales };
        }

        const { index, root } = await loadRegistryIndex(config.registry);
        const registryEntry = index.items.find((i) => i.id === id);
        if (!registryEntry) {
          p.cancel(
            `Unknown registry item "${id}". Run \`dkit list\` to see modules and components.`,
          );
          process.exit(1);
        }
        const primaryIsBlock = registryEntry.type === "dkit:block";

        // Gate premium before any interactive prompts (verifies key with API)
        try {
          await ensurePremiumAccess(registryEntry, config);
        } catch (e) {
          p.cancel(e instanceof Error ? e.message : String(e));
          process.exit(1);
        }

        let withBlocks = opts.with
          ? opts.with.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined;
        const templateOverrides = parseTemplateFlag(opts.template);
        const hasTemplateOverrides = Object.keys(templateOverrides).length > 0;

        // Interactive module install: pick components (defaults pre-selected)
        if (
          !primaryIsBlock &&
          !opts.schemaOnly &&
          !opts.yes &&
          withBlocks === undefined &&
          !hasTemplateOverrides
        ) {
          const uiOptions = listModuleUiOptions(id, index, root);
          if (uiOptions.length) {
            const selected = await multiselect({
              message: `UI components for "${id}"`,
              options: uiOptions.map((o) => ({
                value: o.id,
                label: o.slot ? `${o.id}  [${o.slot}]` : o.id,
                hint: o.isDefault
                  ? o.description
                    ? `default · ${o.description}`
                    : "default"
                  : o.description || undefined,
              })),
              initialValues: uiOptions
                .filter((o) => o.isDefault)
                .map((o) => o.id),
              required: false,
            });
            cancelIf(selected);
            withBlocks = selected as string[];
          } else {
            withBlocks = [];
          }
        }

        const installedModules = new Set(
          Object.keys(existingConfig?.modules ?? {}),
        );
        const plan = resolveInstallPlan(id, index, root, {
          schemaOnly: opts.schemaOnly,
          uiOnly: opts.uiOnly,
          withBlocks,
          templateOverrides,
          installedModules,
        });

        try {
          await ensurePremiumAccessForIds(
            [...plan.modules, ...plan.blocks],
            index,
            config,
          );
        } catch (e) {
          p.cancel(e instanceof Error ? e.message : String(e));
          process.exit(1);
        }

        p.log.info(
          `Plan: modules [${plan.modules.join(", ") || "—"}] · components [${plan.blocks.join(", ") || "—"}] · framework ${framework} · ui kit ${config.uiAdapter}`,
        );
        for (const dep of plan.skippedInstalled) {
          const kept = existingConfig?.modules?.[dep]?.basePath;
          p.log.step(
            kept
              ? `${dep} already installed — skipping (${kept})`
              : `${dep} already installed — skipping`,
          );
        }
        for (const moduleId of plan.modules) {
          if (moduleId === id) continue;
          p.log.step(`also installing ${moduleId} (required by ${id})`);
        }

        // —— Collection prefix (always ask unless --yes) ——
        const prefixDefault =
          opts.prefix ?? config.collectionPrefix ?? "dkit_";
        let collectionPrefix = normalizeCollectionPrefix(prefixDefault);
        if (!opts.yes) {
          const prefixAnswer = await p.text({
            message: "Collection name prefix",
            placeholder: "dkit_",
            initialValue: collectionPrefix,
            validate: (v) => {
              if (v === undefined) return "Required (use empty for none)";
              return undefined;
            },
          });
          cancelIf(prefixAnswer);
          collectionPrefix = normalizeCollectionPrefix(prefixAnswer);
        }
        config = {
          ...config,
          collectionPrefix,
        };
        p.log.step(
          collectionPrefix
            ? `Collections will be prefixed with "${collectionPrefix}" (e.g. posts → ${collectionPrefix}posts)`
            : "No collection prefix — using logical names as-is",
        );

        // —— Route base path: only when selected components declare `route` ——
        const moduleBasePaths: Record<string, string> = {
          ...(config.modules
            ? Object.fromEntries(
                Object.entries(config.modules).map(([k, v]) => [
                  k,
                  v.basePath ?? "",
                ]),
              )
            : {}),
        };
        const routeBlockIds = new Set(blockIdsWithRoutes(plan.blocks, index));

        if (!opts.schemaOnly) {
          for (const moduleId of plan.modules.length
            ? plan.modules
            : await modulesNeedingPathFromBlocks(plan.blocks, index, root)) {
            const loaded = await loadItem(moduleId, config.registry, framework, undefined, config);
            if (loaded.kind !== "module") continue;

            const moduleRouteBlocks = plan.blocks.filter((b) => {
              if (!routeBlockIds.has(b)) return false;
              const be = index.items.find((i) => i.id === b);
              return be ? blockBelongsToModule(be, moduleId) : false;
            });
            // No route-owning components selected → skip path + page scaffold
            if (!moduleRouteBlocks.length) continue;

            const defaultPath =
              loaded.item.manifest.defaultBasePath ??
              config.modules?.[moduleId]?.basePath;
            if (!defaultPath) continue;

            // `--path` only overrides the primary module being added.
            const existingBase = config.modules?.[moduleId]?.basePath;
            const pathOverride =
              opts.path && moduleId === id && !primaryIsBlock
                ? normalizeBasePath(opts.path)
                : undefined;
            // Already in dkit.json (re-add primary, or edge cases): keep path.
            if (existingBase && !pathOverride) {
              moduleBasePaths[moduleId] = normalizeBasePath(existingBase);
              continue;
            }

            const preferred = normalizeBasePath(
              pathOverride ?? existingBase ?? defaultPath,
            );
            const conflicts = routeConflictPaths(
              projectRoot,
              framework,
              preferred,
              config,
            );
            const suggested = suggestAlternateBasePath(
              projectRoot,
              framework,
              preferred,
              config,
            );

            let basePath = preferred;
            if (opts.yes) {
              if (conflicts.length && !opts.path) {
                basePath = suggested;
                p.log.warn(
                  `Route ${preferred} exists — using ${basePath} (--yes). Pass --path to force.`,
                );
              }
            } else {
              if (conflicts.length) {
                p.log.warn(
                  `Path ${preferred} already exists in this project:\n  ${conflicts.map((c) => c.replace(projectRoot + "/", "")).join("\n  ")}`,
                );
              }
              const answer = await p.text({
                message: `Base path for "${moduleId}" page`,
                placeholder: preferred,
                initialValue: conflicts.length ? suggested : preferred,
                validate: (v) => {
                  if (!v?.trim()) return "Path is required";
                  if (!v.trim().startsWith("/"))
                    return "Use a path like /contact";
                  return undefined;
                },
              });
              cancelIf(answer);
              basePath = normalizeBasePath(answer);
              const again = routeConflictPaths(
                projectRoot,
                framework,
                basePath,
                config,
              );
              if (again.length) {
                const proceed = await p.confirm({
                  message: `${basePath} still collides with existing files. Continue anyway?`,
                  initialValue: false,
                });
                cancelIf(proceed);
                if (!proceed) {
                  p.cancel("Pick another path and re-run.");
                  process.exit(0);
                }
              }
            }

            moduleBasePaths[moduleId] = basePath;
            config = {
              ...config,
              modules: {
                ...config.modules,
                [moduleId]: {
                  ...config.modules?.[moduleId],
                  basePath,
                  blocks: mergeBlockIds(
                    config.modules?.[moduleId]?.blocks,
                    plan.blocks.filter((b) => {
                      const be = index.items.find((i) => i.id === b);
                      return be ? blockBelongsToModule(be, moduleId) : false;
                    }),
                  ),
                },
              },
            };
            p.log.step(`Route base for ${moduleId}: ${basePath}`);
          }
        }

        // Detect existing UI up front so schema isn't applied then aborted
        let overwriteUi = Boolean(opts.force);
        const pendingBlocks: LoadedBlock[] = [];
        if (!opts.schemaOnly) {
          for (const blockId of plan.blocks) {
            const loaded = await loadItem(
              blockId,
              config.registry,
              framework,
              config.uiAdapter,
              config,
            );
            if (loaded.kind !== "block") continue;
            pendingBlocks.push(loaded.item);
          }

          // shadcn kit → ensure real @/components/ui pieces exist (auto init/add)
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
              const shadcn = ensureShadcnComponents(
                projectRoot,
                framework,
                needed,
                (msg) => p.log.step(msg),
                { preset: config.shadcnPreset?.trim() || undefined },
              );
              if (!shadcn.ok) {
                p.cancel(shadcn.error ?? "shadcn setup failed");
                process.exit(1);
              }
            }
          }

          if (!opts.dryRun && pendingBlocks.length) {
            const conflicts = pendingBlocks.flatMap((b) =>
              listBlockUiConflicts(projectRoot, config, b),
            );
            if (conflicts.length && !overwriteUi) {
              p.log.warn(
                `The following UI file(s) already exist:\n  ${conflicts.join("\n  ")}`,
              );
              if (opts.yes) {
                p.log.warn(
                  "Keeping existing UI (--yes). Pass --force to overwrite.",
                );
              } else {
                const answer = await p.confirm({
                  message: `Overwrite ${conflicts.length} existing UI file(s)?`,
                  initialValue: false,
                });
                cancelIf(answer);
                overwriteUi = Boolean(answer);
                if (!overwriteUi) {
                  p.log.info("Keeping existing UI files.");
                }
              }
            }
          }
        }

        const { url, token } = getDirectusCreds(projectRoot);
        const modulesNeedingSchema = plan.modules.filter((moduleId) => {
          if (opts.uiOnly) return false;
          // Plan already omits installed deps; skip schema on block-only refresh
          // when the owning module is already recorded.
          if (primaryIsBlock && existingConfig?.modules?.[moduleId]) {
            return false;
          }
          return true;
        });
        const needsDirectus = modulesNeedingSchema.length > 0;

        if (needsDirectus) {
          if (!url || !token) {
            p.cancel(
              "Missing DIRECTUS_URL / DIRECTUS_TOKEN. Run `dkit init` first.",
            );
            process.exit(1);
          }
          if (!opts.dryRun) {
            p.log.warn(
              "This will modify your Directus schema/policies. Prefer a staging instance or backup first.",
            );
          }
        }

        const client =
          url && token ? createTokenClient(url, token) : null;

        if (needsDirectus && client && url && !opts.dryRun) {
          const modsForHeadroom = [];
          for (const moduleId of modulesNeedingSchema) {
            const loaded = await loadItem(
              moduleId,
              config.registry,
              framework,
              undefined,
              config,
            );
            if (loaded.kind === "module") modsForHeadroom.push(loaded.item);
          }
          const planned = plannedTablesForModules(
            modsForHeadroom,
            config,
            collectionPrefix,
          );
          const headroom = await ensureCollectionHeadroom({
            client,
            url,
            plannedTables: planned,
            yes: opts.yes,
            licenseKey: opts.directusLicenseKey,
            allowDisableMultilocale: Boolean(config.multilocale),
            log: {
              step: (m) => p.log.step(m),
              info: (m) => p.log.info(m),
              warn: (m) => p.log.warn(m),
            },
          });
          if (headroom.disableMultilocale) {
            config = { ...config, multilocale: false };
            p.log.warn(
              "Continuing without multilocales to fit Directus Core collection limit.",
            );
          } else if (!headroom.ok) {
            p.cancel(formatCollectionHeadroomError(headroom.headroom));
            process.exit(1);
          }
        }

        const allLogicalCollections = new Set<string>();
        let languagesEnsured = false;

        for (const moduleId of plan.modules) {
          const loaded = await loadItem(moduleId, config.registry, framework, undefined, config);
          if (loaded.kind !== "module") continue;
          const installedForCompanions = new Set([
            ...Object.keys(existingConfig?.modules ?? {}),
            ...plan.modules,
          ]);
          const { module: companionMod, unlocked } = applyPageBuilderCompanions(
            loaded.item,
            installedForCompanions,
          );
          if (unlocked.length) {
            p.log.step(
              `page-builder companions unlocked: ${unlocked.join(", ")} (re-run after installing peers anytime)`,
            );
          }
          const mod = resolveModuleArtifacts(companionMod, config);
          if (
            config.multilocale &&
            mod.manifest.multilocale?.supported !== false
          ) {
            p.log.step(
              `multilocale overlays (${mod.manifest.multilocale?.mode ?? "translations"}) for ${moduleId}`,
            );
          }
          for (const c of mod.resolvedCollections ?? mod.manifest.collections) {
            allLogicalCollections.add(c);
          }

          const alreadyInstalled = Boolean(
            existingConfig?.modules?.[moduleId],
          );
          // Block-only add: don't re-apply schema for modules already in config.
          // Explicit `dkit add <module>` still refreshes schema for that primary.
          const skipSchema =
            opts.uiOnly || (primaryIsBlock && alreadyInstalled);

          if (skipSchema && primaryIsBlock && alreadyInstalled) {
            p.log.step(
              `Module "${moduleId}" already installed — skipping schema`,
            );
          }

          if (!skipSchema && client && url) {
            if (config.multilocale && !languagesEnsured) {
              try {
                await ensureLanguagesCollection(client, url, {
                  dryRun: opts.dryRun,
                  seed: opts.seed,
                  yes: opts.yes,
                  onLog: (m) => p.log.step(m),
                  config,
                  locales: projectLocales,
                });
                languagesEnsured = true;
                allLogicalCollections.add("languages");
              } catch (e) {
                const msg = e instanceof Error ? e.message : String(e);
                p.cancel(`Languages ensure failed: ${msg}`);
                process.exit(1);
              }
            }

            let snapshot = mod.snapshot as ModulePayload["snapshot"];
            let access = mod.access as ModulePayload["access"];
            let flows = mod.flows as ModulePayload["flows"];
            let seed = mod.seed as ModulePayload["seed"];

            if (snapshot && isRestSchema(snapshot)) {
              snapshot = applyCollectionPrefixToRestSchema(
                snapshot,
                collectionPrefix,
              );
            }
            if (access) {
              access = applyCollectionPrefixToAccess(access, collectionPrefix);
            }
            if (flows) {
              flows = applyCollectionPrefixToFlows(flows, collectionPrefix);
            }
            if (seed) {
              if (config.multilocale) {
                seed = remapSeedTranslationLocales(
                  seed,
                  config.defaultLocale ?? "en-US",
                );
              }
              seed = applyCollectionPrefixToSeed(seed, collectionPrefix);
            }

            const logicalCollections =
              mod.resolvedCollections ?? mod.manifest.collections;
            const payload: ModulePayload = {
              snapshot,
              access,
              flows,
              seed,
              collections: logicalCollections.map(
                (c) => buildCollectionMap([c], collectionPrefix)[c]!,
              ),
            };
            try {
              const result = await applyModule(client, url, payload, {
                dryRun: opts.dryRun,
                seed: opts.seed,
                confirmReducedSafety: opts.yes,
                existingServerToken:
                  readEnvLocal(projectRoot)[DIRECTUS_SERVER_TOKEN_ENV],
                onLog: (m) => p.log.step(m),
              });
              if (opts.dryRun) {
                for (const line of result.dryRunPlan) p.log.info(line);
              }
              for (const w of result.warnings) p.log.warn(w);
              if (!opts.dryRun && result.serverToken) {
                upsertEnvLocal(projectRoot, {
                  [DIRECTUS_SERVER_TOKEN_ENV]: result.serverToken,
                });
                p.log.step(
                  `Wrote ${DIRECTUS_SERVER_TOKEN_ENV} to .env.local (dkit Server role)`,
                );
              }
            } catch (e) {
              const msg =
                e instanceof Error
                  ? e.message
                  : typeof e === "object" && e && "errors" in e
                    ? JSON.stringify(e)
                    : String(e);
              p.cancel(`Directus apply failed: ${msg}`);
              process.exit(1);
            }
          }

          if (!opts.dryRun) {
            const libs = writeModuleLib(projectRoot, config, mod);
            for (const t of libs) p.log.step(`wrote ${t}`);
          }
        }

        // Collect collections from dependency modules when only blocks added
        for (const blockId of plan.blocks) {
          const be = index.items.find((i) => i.id === blockId);
          for (const dep of be?.registryDependencies ?? []) {
            const depEntry = index.items.find((i) => i.id === dep);
            if (depEntry?.type === "dkit:module") {
              const loaded = await loadItem(dep, config.registry, framework, undefined, config);
              if (loaded.kind === "module") {
                const depMod = resolveModuleArtifacts(loaded.item, config);
                for (const c of depMod.resolvedCollections ??
                  depMod.manifest.collections) {
                  allLogicalCollections.add(c);
                }
              }
            }
          }
        }

        const installedBlocks: LoadedBlock[] = [...pendingBlocks];

        if (!opts.schemaOnly) {
          if (!opts.dryRun && pendingBlocks.length) {
            const prose = writeSharedProse(projectRoot, true);
            if (prose.written) {
              p.log.step(`wrote ${prose.written}`);
              p.log.info(
                `Import once: @import "../${DKIT_PROSE_REL.replace(/\\/g, "/")}"; (adjust path) — use class "dkit-prose" on rich text`,
              );
            }
            const layout = writeSharedLayout(projectRoot, true);
            if (layout.written) {
              p.log.step(`wrote ${layout.written}`);
              p.log.info(
                `Import once: @import "../${DKIT_LAYOUT_REL.replace(/\\/g, "/")}"; (adjust path) — use .container / .dkit-shell--narrow`,
              );
            }
            const minimal = writeSharedMinimal(projectRoot, true);
            if (minimal.written) {
              p.log.step(`wrote ${minimal.written}`);
              p.log.info(
                `Import once: @import "../${DKIT_MINIMAL_REL.replace(/\\/g, "/")}"; (adjust path) — use .dkit-card / .dkit-label / …`,
              );
            }
          } else if (opts.dryRun && pendingBlocks.length) {
            p.log.info(`ui: would write ${DKIT_PROSE_REL}`);
            p.log.info(`ui: would write ${DKIT_LAYOUT_REL}`);
            p.log.info(`ui: would write ${DKIT_MINIMAL_REL}`);
          }

          const needsInfiniteList = pendingBlocks.some((block) =>
            blockNeedsInfiniteList(block.manifest.id),
          );
          if (needsInfiniteList) {
            if (opts.dryRun) {
              p.log.info("ui: would write components/dkit/infinite-list.tsx");
            } else {
              const infiniteListFile = writeInfiniteList(projectRoot, config);
              p.log.step(`wrote ${infiniteListFile}`);
            }
          }

          for (const block of pendingBlocks) {
            if (opts.dryRun) {
              p.log.info(
                `ui: would write ${block.uiFiles.length} file(s) for ${block.manifest.id} (${framework}/${block.uiKit})`,
              );
              continue;
            }
            const { written, skipped } = writeBlockUi(
              projectRoot,
              config,
              block,
              overwriteUi,
            );
            for (const f of written) p.log.step(`wrote ${f}`);
            for (const f of skipped) p.log.info(`skipped ${f}`);
          }
        }

        // Record / merge installed components on each affected module
        if (!opts.schemaOnly && plan.blocks.length) {
          const skipped = new Set(plan.skippedInstalled);
          const touchedModules = new Set<string>([
            ...plan.modules,
            ...(await modulesNeedingPathFromBlocks(plan.blocks, index, root)),
          ]);
          for (const blockId of plan.blocks) {
            const be = index.items.find((i) => i.id === blockId);
            for (const dep of be?.registryDependencies ?? []) {
              const d = index.items.find((i) => i.id === dep);
              // Soft cross-deps (cart-page → products): don't rewrite skipped modules
              if (d?.type === "dkit:module" && !skipped.has(dep)) {
                touchedModules.add(dep);
              }
            }
          }
          for (const dep of skipped) touchedModules.delete(dep);
          for (const moduleId of touchedModules) {
            const forModule = plan.blocks.filter((b) => {
              const be = index.items.find((i) => i.id === b);
              return be ? blockBelongsToModule(be, moduleId) : false;
            });
            const mergedBlocks = mergeBlockIds(
              config.modules?.[moduleId]?.blocks,
              forModule,
            );
            const slots = await resolveSlotPrimaries({
              moduleId,
              mergedBlocks,
              planBlocks: plan.blocks,
              index,
              registryRoot: root,
              existingSlots: config.modules?.[moduleId]?.slots,
              templateOverrides,
              yes: Boolean(opts.yes),
            });
            config = {
              ...config,
              modules: {
                ...config.modules,
                [moduleId]: {
                  ...config.modules?.[moduleId],
                  blocks: mergedBlocks,
                  slots,
                },
              },
            };
          }
        }

        // Scaffold routes that import the chosen block file directly (no barrel).
        if (!opts.dryRun && !opts.schemaOnly && installedBlocks.length) {
          const skipped = new Set(plan.skippedInstalled);
          const moduleIds = new Set<string>([
            ...plan.modules,
            ...(await modulesNeedingPathFromBlocks(plan.blocks, index, root)),
          ]);
          for (const dep of skipped) moduleIds.delete(dep);
          if (moduleIds.size === 0) {
            for (const b of installedBlocks) {
              const dep = b.manifest.registryDependencies?.[0];
              if (dep && !skipped.has(dep)) moduleIds.add(dep);
            }
          }
          for (const moduleId of moduleIds) {
            const recorded = config.modules?.[moduleId]?.blocks ?? [];
            const routeBlocks: LoadedBlock[] = [];
            const seen = new Set<string>();
            for (const blockId of recorded) {
              if (seen.has(blockId)) continue;
              seen.add(blockId);
              const fromPending = installedBlocks.find(
                (b) => b.manifest.id === blockId,
              );
              if (fromPending) {
                routeBlocks.push(fromPending);
                continue;
              }
              try {
                const loaded = await loadItem(
                  blockId,
                  config.registry,
                  framework,
                  config.uiAdapter,
                  config,
                );
                if (loaded.kind === "block") routeBlocks.push(loaded.item);
              } catch {
                // Previously recorded id no longer in registry — skip
              }
            }
            if (!routeBlocks.length) continue;
            const slotPrimaries = config.modules?.[moduleId]?.slots;
            const basePath =
              moduleBasePaths[moduleId] ??
              config.modules?.[moduleId]?.basePath;
            const routeTargets = routeTargetsFromBlocks(routeBlocks, {
              componentsAlias: config.aliases.components,
              moduleId,
              framework,
              slotPrimaries,
            });
            if (!basePath || !Object.keys(routeTargets).length) continue;

            const logRoute = (route: {
              written?: string;
              skipped?: string;
              note?: string;
            }) => {
              if (route.written) p.log.step(`wrote ${route.written}`);
              if (route.skipped) p.log.info(`skipped ${route.skipped}`);
              if (route.note) p.log.info(route.note);
            };

            if (routeTargets.index) {
              logRoute(
                writeModuleIndexRoute(
                  projectRoot,
                  config,
                  moduleId,
                  basePath,
                  overwriteUi,
                  routeTargets.index,
                ),
              );
              // Products: SEO category paths reuse the list primary (no category slot)
              if (moduleId === "products") {
                logRoute(
                  writeModuleCategoryRoute(
                    projectRoot,
                    config,
                    moduleId,
                    basePath,
                    overwriteUi,
                    routeTargets.index,
                  ),
                );
              }
            }
            if (routeTargets.slug) {
              logRoute(
                writeModuleSlugRoute(
                  projectRoot,
                  config,
                  moduleId,
                  basePath,
                  overwriteUi,
                  routeTargets.slug,
                ),
              );
            }
            // Form-only modules claim basePath via `static`. When a list `index`
            // also exists (e.g. careers), keep the list — form UI is embedded in detail.
            if (routeTargets.static && !routeTargets.index) {
              logRoute(
                writeModuleFormRoute(
                  projectRoot,
                  config,
                  moduleId,
                  basePath,
                  overwriteUi,
                  routeTargets.static,
                ),
              );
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
            ...buildCollectionMap(
              [...allLogicalCollections],
              collectionPrefix,
            ),
          };
          config = { ...config, collections: collectionMap };
          const configFile = writeDkitRuntimeConfig(
            projectRoot,
            config,
            collectionMap,
          );
          const { client, schema } = writeClient(
            projectRoot,
            config,
            collectionMap,
          );
          const helpersFile = writeQueryHelpers(projectRoot, config);
          const pathsFile = writePathHelpers(projectRoot, config);
          // Always write locale.ts — paths.moduleHref may import it when multilocales is on.
          const localeFile = writeLocaleBridge(projectRoot, config);
          const peers = writePageBuilderPeers(projectRoot, config);
          const cartPeers = writeProductsCartPeers(projectRoot, config);
          const shellStubs = writeSiteShellPeerStubs(projectRoot, config);
          p.log.step(`wrote ${helpersFile}`);
          p.log.step(`wrote ${pathsFile}`);
          p.log.step(`wrote ${localeFile}`);
          writeProjectConfig(projectRoot, config);
          p.log.step(`wrote ${configFile}`);
          p.log.step(`wrote ${client}`);
          p.log.step(`wrote ${schema}`);
          if (peers) p.log.step(`wrote ${peers}`);
          if (cartPeers) p.log.step(`wrote ${cartPeers}`);
          if (shellStubs.length) {
            p.log.step(
              `wrote ${shellStubs.length} site-shell peer stub(s)`,
            );
          }
          p.log.step(`updated dkit.json (prefix + module paths)`);
        }

        p.note(
          [
            collectionPrefix
              ? `Prefix: ${collectionPrefix}`
              : "Prefix: (none)",
            ...Object.entries(moduleBasePaths)
              .filter(([, v]) => v)
              .map(([k, v]) => {
                const mods = installedBlocks.filter((b) =>
                  blockBelongsToModule(b.manifest, k),
                );
                const kinds = routeExportsFromBlocks(
                  mods,
                  config.modules?.[k]?.slots,
                );
                const urls: string[] = [];
                if (kinds.index || kinds.static) {
                  urls.push(v === "/" ? "/" : v);
                }
                if (kinds.slug) {
                  urls.push(
                    v === "/" ? "/{slug}" : joinModulePath(v, "{slug}"),
                  );
                }
                return urls.length
                  ? `Path ${k}: ${v}  →  ${urls.join(", ")}`
                  : `Path ${k}: ${v}`;
              }),
            "",
            "Pages are scaffolded only for components that declare route (re-run with --force to replace).",
          ].join("\n"),
          "Install summary",
        );

        p.outro(opts.dryRun ? pc.yellow("Dry run complete") : pc.green("Done"));
      },
    );
}

async function modulesNeedingPathFromBlocks(
  blocks: string[],
  index: { items: Array<{ id: string; type: string; registryDependencies?: string[] }> },
  _root: string,
): Promise<string[]> {
  const mods = new Set<string>();
  for (const b of blocks) {
    const be = index.items.find((i) => i.id === b);
    for (const dep of be?.registryDependencies ?? []) {
      const d = index.items.find((i) => i.id === dep);
      if (d?.type === "dkit:module") mods.add(dep);
    }
  }
  return [...mods];
}

/**
 * When several installed blocks share a slot (e.g. two list variants), pick
 * which one owns the page alias (List / Detail / Form) and store it in dkit.json.
 */
async function resolveSlotPrimaries(opts: {
  moduleId: string;
  mergedBlocks: string[];
  planBlocks: string[];
  index: Parameters<typeof groupBlockIdsBySlot>[1];
  registryRoot: string;
  existingSlots?: Record<string, string>;
  templateOverrides: ReturnType<typeof parseTemplateFlag>;
  yes: boolean;
}): Promise<Record<string, string>> {
  const bySlot = groupBlockIdsBySlot(opts.mergedBlocks, opts.index);
  const next: Record<string, string> = { ...(opts.existingSlots ?? {}) };
  const slotOpts = {
    moduleId: opts.moduleId,
    index: opts.index,
    registryRoot: opts.registryRoot,
  };

  for (const [slot, candidates] of Object.entries(bySlot)) {
    if (candidates.length === 0) continue;
    // Companion slots (embed, …) are not pages — skip primary picker
    if (!isPagePrimarySlot(slot, slotOpts)) continue;

    if (candidates.length === 1) {
      next[slot] = candidates[0]!;
      continue;
    }

    const existing = next[slot];
    const addingCompetitor = opts.planBlocks.some(
      (b) => candidates.includes(b) && b !== existing,
    );
    const needsChoice =
      !existing ||
      !candidates.includes(existing) ||
      addingCompetitor;

    if (!needsChoice && existing) {
      next[slot] = existing;
      continue;
    }

    const fallback = pickDefaultSlotPrimary(slot, candidates, {
      existing,
      templateOverrides: opts.templateOverrides,
      moduleId: opts.moduleId,
      index: opts.index,
      registryRoot: opts.registryRoot,
    });

    if (opts.yes) {
      next[slot] = fallback;
      p.log.step(
        `${opts.moduleId} ${slot} page → ${fallback} (--yes)`,
      );
      continue;
    }

    const options = candidates.map((id) => {
      const entry = opts.index.items.find((i) => i.id === id);
      return {
        value: id,
        label: entry?.title ? `${entry.title} (${id})` : id,
        hint: entry?.description,
      };
    });
    const picked = await p.select({
      message: `Which component drives the ${slot} page for "${opts.moduleId}"?`,
      options,
      initialValue: fallback,
    });
    cancelIf(picked);
    next[slot] = picked as string;
  }

  // Drop primaries for slots that no longer have installed blocks / aren't page slots
  for (const slot of Object.keys(next)) {
    if (!bySlot[slot]?.length || !isPagePrimarySlot(slot, slotOpts)) {
      delete next[slot];
    }
  }

  return next;
}
