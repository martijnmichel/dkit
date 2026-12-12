import { Command } from "commander";
import * as p from "@clack/prompts";
import pc from "picocolors";
import fs from "node:fs";
import path from "node:path";
import { createTokenClient } from "@dkit/schema";
import {
  DkitProjectConfigSchema,
  normalizeCollectionPrefix,
  parseLocalesList,
  resolveProjectLocales,
  type LocaleAdapter,
  type UiAdapter,
} from "@dkit/shared";
import { getDirectusCreds, upsertEnvLocal } from "../lib/env.js";
import { scaffoldFrameworkApp } from "../lib/scaffold.js";
import { detectPackageManager } from "../lib/framework.js";
import {
  readProjectConfig,
  writeClient,
  writePathHelpers,
  writeProjectConfig,
  writeQueryHelpers,
} from "../lib/write-files.js";
import { writeLocaleBridge } from "../lib/write-locale.js";
import { writeDkitRuntimeConfig } from "../lib/write-config.js";
import {
  loadRegistryIndex,
  loadItem,
  type LoadedModule,
} from "../lib/registry.js";
import {
  expandRecipePlan,
  loadRecipe,
  recipeSupportsMultilocale,
} from "../lib/recipes.js";
import { installModulesBatch } from "../lib/install-batch.js";
import {
  DIRECTUS_COMPOSE_DEFAULT_URL,
  directusComposeExists,
  directusComposeInstructions,
} from "../lib/write-directus-compose.js";
import { writeRecipeSite } from "../lib/write-recipe-site.js";
import { ensurePremiumAccess } from "../lib/premium-fetch.js";
import { normalizeBasePath } from "../lib/routes.js";
import { installDependency } from "../lib/install-dep.js";
import { patchNextConfigForDirectus } from "../lib/patch-next-config.js";
import { ensureProseCssImport } from "../lib/write-prose.js";
import { ensureLayoutCssImport } from "../lib/write-layout.js";
import { writeSharedUi } from "../lib/write-shared-ui.js";
import { ensureLocaleRuntime } from "../lib/locale-setup.js";
import { fetchDirectusLanguageLocales } from "../lib/ensure-languages.js";
import {
  ensureCollectionHeadroom,
  plannedTablesForModules,
} from "../lib/directus-license.js";
import {
  railwaySetupNote,
  setupDirectus,
  type DirectusSetupMode,
} from "../lib/setup-directus.js";
import {
  DEFAULT_SHADCN_PRESET,
  SHADCN_PRESET_OPTIONS,
} from "../lib/shadcn.js";

function cancelIf<T>(value: T | symbol): asserts value is T {
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(0);
  }
}

async function verifyDirectus(url: string, token: string): Promise<void> {
  const client = createTokenClient(url, token);
  await client.request(() => ({
    path: "/users/me",
    method: "GET",
  }));
}

async function promptCreds(opts: {
  url?: string;
  token?: string;
  yes?: boolean;
  afterCompose?: boolean;
  projectRoot: string;
}): Promise<{ url: string; token: string } | null> {
  const existing = getDirectusCreds(opts.projectRoot);
  if (opts.yes) {
    const url = opts.url ?? existing.url;
    const token = opts.token ?? existing.token;
    if (!url || !token) return null;
    return { url, token };
  }

  if (opts.afterCompose) {
    p.note(directusComposeInstructions(), "Directus");
    p.log.info("Waiting until Directus is up and you have a static token…");
  }

  const url = await p.text({
    message: "Directus URL",
    placeholder: DIRECTUS_COMPOSE_DEFAULT_URL,
    initialValue:
      opts.url ?? existing.url ?? DIRECTUS_COMPOSE_DEFAULT_URL,
    validate: (v) => (!v?.trim() ? "URL is required" : undefined),
  });
  cancelIf(url);

  let token = opts.token ?? existing.token;
  if (token) {
    const reuse = await p.confirm({
      message: opts.token
        ? "Use the token from --token?"
        : "Use existing DIRECTUS_TOKEN?",
      initialValue: true,
    });
    cancelIf(reuse);
    if (!reuse) token = undefined;
  }
  if (!token) {
    const entered = await p.password({
      message: "Static admin token",
      validate: (v) => (!v ? "Token is required" : undefined),
    });
    cancelIf(entered);
    token = entered;
  }

  const spin = p.spinner();
  spin.start("Checking Directus…");
  try {
    await verifyDirectus(url.trim(), token);
    spin.stop("Directus OK");
  } catch (e) {
    spin.stop("Directus check failed");
    const retry = await p.confirm({
      message:
        "Could not reach Directus (still booting?). Try again with the same URL/token?",
      initialValue: true,
    });
    cancelIf(retry);
    if (!retry) {
      throw e instanceof Error ? e : new Error(String(e));
    }
    const spin2 = p.spinner();
    spin2.start("Checking Directus again…");
    await verifyDirectus(url.trim(), token);
    spin2.stop("Directus OK");
  }

  return { url: url.trim(), token };
}

export function createCommand(): Command {
  return new Command("create")
    .description(
      "Create a new Next.js project from a dkit recipe (greenfield)",
    )
    .argument(
      "[recipe]",
      "Recipe id (blog, business, artist, restaurant, influencer)",
    )
    .argument(
      "[directory]",
      "Project directory (default: recipe id)",
    )
    .option("--url <url>", "Directus URL")
    .option("--token <token>", "Static admin token")
    .option("--prefix <prefix>", "Collection prefix (default dkit_)")
    .option("--yes", "Non-interactive (requires --url/--token for full apply)")
    .option("--seed", "Import seed data (default on)", true)
    .option("--directus-compose", "Write local Directus docker compose")
    .option(
      "--railway",
      "Provision Directus on Railway (auto-installs CLI; runs railway login)",
    )
    .option("--multilocale", "Enable content multilocales")
    .option(
      "--default-locale <code>",
      "Default content locale (languages.code); with --multilocale",
    )
    .option(
      "--locales <list>",
      "Comma-separated content locales; with --multilocale",
    )
    .option(
      "--locale-adapter <name>",
      "Locale bridge: none | next-intl | i18next | custom",
    )
    .option(
      "--continue",
      "Finish a pending recipe (schema/seed after Directus is ready)",
    )
    .option("--force", "Overwrite existing site/UI files")
    .option(
      "--directus-license-key <key>",
      "Directus 12+ license key when Core collection limit is too low (or set DKIT_DIRECTUS_LICENSE_KEY)",
    )
    .option(
      "--preset <name>",
      `shadcn style preset (${SHADCN_PRESET_OPTIONS.map((o) => o.value).join("|")})`,
    )
    .action(
      async (
        recipeArg: string | undefined,
        directoryArg: string | undefined,
        opts: {
          url?: string;
          token?: string;
          prefix?: string;
          yes?: boolean;
          seed?: boolean;
          directusCompose?: boolean;
          railway?: boolean;
          multilocale?: boolean;
          defaultLocale?: string;
          locales?: string;
          localeAdapter?: string;
          continue?: boolean;
          force?: boolean;
          directusLicenseKey?: string;
          preset?: string;
        },
      ) => {
        p.intro(pc.bgCyan(pc.black(" dkit create ")));

        // Commander: --no-seed sets seed=false when using .option("--seed", …, true)
        const seed = opts.seed !== false;
        const parentCwd = process.cwd();

        if (opts.directusCompose && opts.railway) {
          p.cancel("Pass only one of --directus-compose or --railway");
          process.exit(1);
        }

        // —— Continue pending apply in current project ——
        if (opts.continue) {
          await continuePending({
            projectRoot: parentCwd,
            url: opts.url,
            token: opts.token,
            yes: opts.yes,
            seed,
            directusLicenseKey: opts.directusLicenseKey,
          });
          return;
        }

        // ═══════════════════════════════════════════
        // Phase 1 — questions only (no project writes)
        // ═══════════════════════════════════════════

        let recipeId = recipeArg;
        if (!recipeId) {
          if (opts.yes) {
            p.cancel("Pass a recipe id: dkit create blog my-site");
            process.exit(1);
          }
          const { index } = await loadRegistryIndex(undefined);
          const recipes = index.items.filter((i) => i.type === "dkit:recipe");
          const pick = await p.select({
            message: "Which recipe?",
            options: recipes.map((r) => ({
              value: r.id,
              label: `${r.title}${r.access?.tier === "premium" ? " (premium)" : ""}`,
              hint: r.description,
            })),
          });
          cancelIf(pick);
          recipeId = pick as string;
        }

        const dirName = directoryArg?.trim() || recipeId;
        const projectRoot = path.resolve(parentCwd, dirName);

        if (fs.existsSync(projectRoot)) {
          const files = fs.readdirSync(projectRoot).filter((f) => f !== ".git");
          if (files.length) {
            p.cancel(
              `Directory "${dirName}" exists and is not empty. Choose another name.`,
            );
            process.exit(1);
          }
        }

        // Load recipe (premium gate) — read-only registry access
        let configStub = DkitProjectConfigSchema.parse({
          framework: "next",
          uiAdapter: "shadcn" as UiAdapter,
        });
        const existingCfg = readProjectConfig(parentCwd);
        if (existingCfg?.licenseKey) {
          configStub = { ...configStub, licenseKey: existingCfg.licenseKey };
        }

        const { index, root: registryRoot } = await loadRegistryIndex(
          configStub.registry,
        );
        const registryEntry = index.items.find(
          (i) => i.id === recipeId && i.type === "dkit:recipe",
        );
        if (!registryEntry) {
          p.cancel(`Unknown recipe "${recipeId}". Run \`dkit list\`.`);
          process.exit(1);
        }
        try {
          await ensurePremiumAccess(registryEntry, configStub);
        } catch (e) {
          p.cancel(e instanceof Error ? e.message : String(e));
          process.exit(1);
        }

        const recipe = await loadRecipe(recipeId, registryRoot, configStub);

        // shadcn style — recipe default, then --preset / prompt / --yes fallback
        const recipePreset = recipe.manifest.shadcnPreset?.trim() || "";
        let shadcnPreset = opts.preset?.trim() || "";
        if (!shadcnPreset && opts.yes) {
          shadcnPreset = recipePreset || DEFAULT_SHADCN_PRESET;
        }
        if (!shadcnPreset) {
          const initial =
            (recipePreset &&
            SHADCN_PRESET_OPTIONS.some((o) => o.value === recipePreset)
              ? recipePreset
              : DEFAULT_SHADCN_PRESET) as typeof DEFAULT_SHADCN_PRESET;
          const pick = await p.select({
            message: "shadcn style (components install with this preset)",
            options: SHADCN_PRESET_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
              hint: "hint" in o ? (o.hint as string) : undefined,
            })),
            initialValue: initial,
          });
          cancelIf(pick);
          shadcnPreset = pick as string;
        }
        p.log.info(`shadcn preset: ${shadcnPreset}`);

        // Directus source choice only — provision runs after create-next-app
        let setupMode: DirectusSetupMode | null = null;
        if (opts.directusCompose) setupMode = "local";
        else if (opts.railway) setupMode = "railway";
        else if (opts.url && opts.token) setupMode = "existing";
        else if (!opts.yes) {
          const pick = await p.select({
            message: "Directus for this project?",
            options: [
              {
                value: "local" as const,
                label: "Local Docker Compose",
                hint: "writes docker/directus/compose.yaml",
              },
              {
                value: "railway" as const,
                label: "Setup me up an instance (Railway)",
                hint: "railway login · pay-as-you-go",
              },
              {
                value: "existing" as const,
                label: "I already have a Directus URL",
                hint: "paste URL + static admin token",
              },
            ],
            initialValue: "local",
          });
          cancelIf(pick);
          setupMode = pick as DirectusSetupMode;
        }

        // Localization (Directus language prefill happens after provision)
        let multilocale = false;
        let localeAdapter: LocaleAdapter = "none";
        let defaultLocale = "en-US";
        let locales: string[] = [defaultLocale];
        let scaffoldLocale = false;

        if (recipeSupportsMultilocale(recipe.manifest)) {
          if (opts.multilocale) multilocale = true;
          else if (opts.yes) multilocale = false;
          else {
            const pick = await p.confirm({
              message:
                "Enable multilocales? (Directus content translations on install)",
              initialValue: false,
            });
            cancelIf(pick);
            multilocale = Boolean(pick);
          }

          if (multilocale) {
            if (opts.yes) {
              defaultLocale = opts.defaultLocale?.trim() || "en-US";
              const fromFlag = parseLocalesList(opts.locales);
              locales = resolveProjectLocales({
                defaultLocale,
                locales: fromFlag.length ? fromFlag : [defaultLocale],
              });
            } else {
              const loc = await p.text({
                message: "Default content locale (languages.code)",
                initialValue: opts.defaultLocale?.trim() || "en-US",
                validate: (v) =>
                  !v?.trim() ? "Locale code is required" : undefined,
              });
              cancelIf(loc);
              defaultLocale = loc.trim() || "en-US";

              const localesAnswer = await p.text({
                message: "Content locales (comma-separated)",
                initialValue: opts.locales?.trim() || defaultLocale,
                validate: (v) =>
                  !parseLocalesList(v).length
                    ? "At least one locale is required"
                    : undefined,
              });
              cancelIf(localesAnswer);
              locales = resolveProjectLocales({
                defaultLocale,
                locales: parseLocalesList(localesAnswer),
              });
            }

            localeAdapter = "next-intl";
            scaffoldLocale = true;
          }
        } else if (opts.multilocale) {
          p.cancel(
            `Recipe "${recipeId}" does not support multilocales.`,
          );
          process.exit(1);
        }

        if (multilocale) {
          for (const spec of recipe.manifest.modules) {
            const loaded = await loadItem(
              spec.id,
              registryRoot,
              "next",
              undefined,
              configStub,
            );
            if (
              loaded.kind === "module" &&
              loaded.item.manifest.multilocale?.supported === false
            ) {
              p.cancel(
                `Module "${spec.id}" does not support multilocales; cannot enable for this recipe.`,
              );
              process.exit(1);
            }
          }
        }

        const collectionPrefix = normalizeCollectionPrefix(
          opts.prefix ?? "dkit_",
        );

        // ═══════════════════════════════════════════
        // Phase 2 — Next.js first, then Directus into the project
        // ═══════════════════════════════════════════

        p.log.step("Starting setup…");
        if (!fs.existsSync(projectRoot)) {
          fs.mkdirSync(projectRoot, { recursive: true });
        } else {
          const preexisting = fs
            .readdirSync(projectRoot)
            .filter((f) => f !== ".git");
          if (preexisting.length) {
            p.cancel(
              `Directory "${dirName}" is not empty (${preexisting.slice(0, 5).join(", ")}). Choose another name.`,
            );
            process.exit(1);
          }
        }

        const pm = detectPackageManager(parentCwd);
        const scaffoldSpin = p.spinner();
        scaffoldSpin.start("Creating Next.js app…");
        const scaffold = scaffoldFrameworkApp(projectRoot, "next", pm);
        if (!scaffold.ok) {
          scaffoldSpin.stop("Next.js scaffold failed");
          p.cancel(scaffold.error ?? "create-next-app failed");
          process.exit(1);
        }
        scaffoldSpin.stop("Next.js project created");
        if (patchNextConfigForDirectus(projectRoot)) {
          p.log.step("next.config: disabled cacheComponents for Directus");
        }

        let wroteCompose = false;
        let creds: { url: string; token: string } | null = null;
        if (setupMode === "local") {
          try {
            const local = await setupDirectus({
              projectRoot,
              mode: "local",
            });
            if (local.mode !== "local") {
              throw new Error("Expected local Directus setup");
            }
            wroteCompose = true;
            p.log.step(`wrote ${local.composePath}`);
          } catch (e) {
            p.cancel(e instanceof Error ? e.message : String(e));
            process.exit(1);
            return;
          }
        } else if (setupMode === "railway") {
          try {
            const hosted = await setupDirectus({
              projectRoot,
              mode: "railway",
              yes: opts.yes,
              name: dirName,
              writeEnv: true,
            });
            if (hosted.mode !== "railway") {
              throw new Error("Expected Railway Directus setup");
            }
            p.note(railwaySetupNote(hosted), "Directus (Railway)");
            creds = { url: hosted.url, token: hosted.token };
          } catch (e) {
            p.log.warn(e instanceof Error ? e.message : String(e));
            p.log.info(
              "Railway provisioning failed — enter an existing Directus URL and token instead.",
            );
          }
        }

        if (!creds) {
          try {
            creds = await promptCreds({
              url: opts.url,
              token: opts.token,
              yes: opts.yes,
              afterCompose: wroteCompose,
              projectRoot,
            });
          } catch (e) {
            p.cancel(e instanceof Error ? e.message : String(e));
            process.exit(1);
            return;
          }
        }

        const deferSchema = !creds;
        if (deferSchema) {
          p.log.warn(
            "No Directus token yet — writing frontend only. Later: dkit create --continue --url … --token …",
          );
        }

        if (creds && multilocale) {
          const spinLang = p.spinner();
          spinLang.start("Checking Directus languages…");
          const fromDirectus = await fetchDirectusLanguageLocales(
            createTokenClient(creds.url, creds.token),
          );
          if (fromDirectus?.length) {
            spinLang.stop(
              `Found languages in Directus: ${fromDirectus.join(", ")}`,
            );
          } else {
            spinLang.stop(
              "No languages collection rows yet (or not readable)",
            );
          }
        }

        if (creds && !deferSchema) {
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
            DkitProjectConfigSchema.parse({
              framework: "next",
              uiAdapter: "shadcn" as UiAdapter,
              multilocale,
              defaultLocale,
              locales,
              collectionPrefix,
            }),
            collectionPrefix,
          );
          const headroom = await ensureCollectionHeadroom({
            client: createTokenClient(creds.url, creds.token),
            url: creds.url,
            plannedTables: planned,
            yes: opts.yes,
            licenseKey: opts.directusLicenseKey,
            allowDisableMultilocale: multilocale,
            log: {
              step: (m) => p.log.step(m),
              info: (m) => p.log.info(m),
              warn: (m) => p.log.warn(m),
            },
          });
          if (headroom.disableMultilocale) {
            multilocale = false;
            localeAdapter = "none";
            scaffoldLocale = false;
            p.log.warn(
              "Continuing without multilocales to fit Directus Core collection limit.",
            );
          } else if (!headroom.ok) {
            p.cancel(
              headroom.headroom
                ? `Directus collections limit: need ${headroom.headroom.needed} new → ${headroom.headroom.projected}/${headroom.headroom.limit ?? 25}. Pass --directus-license-key or set DKIT_DIRECTUS_LICENSE_KEY (OIG: https://directus.com/oig).`
                : "Directus collections limit exceeded.",
            );
            process.exit(1);
          }
        }

        const sdkInstall = installDependency(projectRoot, "@directus/sdk");
        if (sdkInstall.ok && !sdkInstall.skipped) {
          p.log.step("installed @directus/sdk");
        } else if (!sdkInstall.ok) {
          p.log.warn(
            `Could not install @directus/sdk — run: ${sdkInstall.command || "pnpm add @directus/sdk"}`,
          );
        }

        let config = DkitProjectConfigSchema.parse({
          framework: "next",
          uiAdapter: "shadcn",
          shadcnPreset,
          collectionPrefix,
          multilocale,
          defaultLocale,
          localeAdapter,
          ...(multilocale
            ? { localeFolder: "[locale]", locales }
            : {}),
          recipe: recipeId,
        });

        if (creds) {
          upsertEnvLocal(projectRoot, {
            DIRECTUS_URL: creds.url,
            DIRECTUS_TOKEN: creds.token,
            NEXT_PUBLIC_DIRECTUS_URL: creds.url,
          });
        }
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
          for (const n of runtime.notes) p.log.info(n);
        }
        if (multilocale && localeAdapter === "next-intl") {
          const switcher = writeSharedUi(projectRoot, "locale-switcher", config);
          p.log.step(
            `wrote ${path.relative(projectRoot, switcher)} (shared)`,
          );
        }
        p.log.step("wrote dkit.json + lib/dkit helpers");

        const expanded = expandRecipePlan(
          recipe.manifest,
          index,
          registryRoot,
        );

        // Fill missing basePaths + collect npm deps from module manifests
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
            moduleBasePaths[moduleId] = normalizeBasePath(
              moduleBasePaths[moduleId]!,
            );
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
            p.log.step(`installed ${pkg}`);
          } else if (!inst.ok) {
            p.log.warn(
              `Could not install ${pkg} — run: ${inst.command || `pnpm add ${pkg}`}`,
            );
          }
        }

        // —— Install modules (or defer schema) ——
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
            shadcnPreset,
            log: {
              step: (m) => p.log.step(m),
              info: (m) => p.log.info(m),
              warn: (m) => p.log.warn(m),
            },
          });
          config = {
            ...readProjectConfig(projectRoot)!,
            recipePending: { id: recipeId, seed },
            recipe: recipeId,
            shadcnPreset,
          };
          writeProjectConfig(projectRoot, config);
        } else {
          p.log.warn(
            "This will modify your Directus schema/policies. Prefer staging or a backup.",
          );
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
            shadcnPreset,
            yes: true,
            seed,
            force: true,
            url: creds!.url,
            token: creds!.token,
            directusLicenseKey: opts.directusLicenseKey,
            // Already resolved in preflight (or flipped off)
            allowDisableMultilocale: false,
            log: {
              step: (m) => p.log.step(m),
              info: (m) => p.log.info(m),
              warn: (m) => p.log.warn(m),
            },
          });
          config = {
            ...batch.config,
            recipe: recipeId,
            recipePending: undefined,
          };
          writeProjectConfig(projectRoot, config);
        }

        // —— Recipe site overlay ——
        // After next-intl scaffold, pages must land under `[locale]` (not app/).
        const site = writeRecipeSite(projectRoot, recipe.dir, {
          force: opts.force !== false,
          localeFolder: multilocale ? (config.localeFolder ?? "[locale]") : undefined,
        });
        for (const f of site.written) p.log.step(`wrote ${f}`);
        for (const f of site.skipped) p.log.info(`skipped ${f}`);

        const proseImport = ensureProseCssImport(projectRoot);
        if (proseImport.patched) {
          p.log.step(`imported prose.css in ${proseImport.patched}`);
        }
        const layoutImport = ensureLayoutCssImport(projectRoot);
        if (layoutImport.patched) {
          p.log.step(`imported layout.css in ${layoutImport.patched}`);
        }

        // schema-dts — typed JSON-LD (Next.js JSON-LD guide)
        const schemaDts = installDependency(projectRoot, "schema-dts", {
          dev: true,
        });
        if (schemaDts.ok && !schemaDts.skipped) {
          p.log.step("installed schema-dts (dev)");
        } else if (!schemaDts.ok) {
          p.log.warn(
            `Could not install schema-dts — run: ${schemaDts.command || "pnpm add -D schema-dts"}`,
          );
        }

        const nextSteps = [
          `cd ${dirName}`,
          wroteCompose
            ? `docker compose -f docker/directus/compose.yaml up -d`
            : null,
          deferSchema
            ? wroteCompose
              ? `dkit create --continue --url http://localhost:8010 --token <token>`
              : `dkit create --continue --url <DIRECTUS_URL> --token <token>`
            : null,
          `pnpm dev  # or npm run dev`,
        ].filter(Boolean) as string[];

        p.note(nextSteps.join("\n"), "Next steps");
        p.outro(
          deferSchema
            ? pc.yellow("Project created (schema pending)")
            : pc.green(`Created ${recipeId} → ${dirName}`),
        );
      },
    );
}

async function continuePending(args: {
  projectRoot: string;
  url?: string;
  token?: string;
  yes?: boolean;
  seed: boolean;
  directusLicenseKey?: string;
}): Promise<void> {
  const existing = readProjectConfig(args.projectRoot);
  if (!existing?.recipePending?.id) {
    p.cancel("No pending recipe in dkit.json (recipePending).");
    process.exit(1);
  }
  const recipeId = existing.recipePending.id;
  const seed = args.seed && existing.recipePending.seed !== false;

  const creds = await promptCreds({
    url: args.url,
    token: args.token,
    yes: args.yes,
    afterCompose: directusComposeExists(args.projectRoot),
    projectRoot: args.projectRoot,
  });
  if (!creds) {
    p.cancel("Need --url and --token to continue.");
    process.exit(1);
  }

  upsertEnvLocal(args.projectRoot, {
    DIRECTUS_URL: creds.url,
    DIRECTUS_TOKEN: creds.token,
  });

  const recipe = await loadRecipe(recipeId, existing.registry, existing);
  const { index, root: registryRoot } = await loadRegistryIndex(
    existing.registry,
  );
  const expanded = expandRecipePlan(recipe.manifest, index, registryRoot);
  const moduleBasePaths: Record<string, string> = {
    ...expanded.moduleBasePaths,
  };
  for (const [id, mod] of Object.entries(existing.modules ?? {})) {
    if (mod.basePath) moduleBasePaths[id] = mod.basePath;
  }
  for (const moduleId of expanded.modules) {
    if (moduleBasePaths[moduleId]) continue;
    const loaded = await loadItem(
      moduleId,
      existing.registry,
      "next",
      undefined,
      existing,
    );
    if (loaded.kind === "module" && loaded.item.manifest.defaultBasePath) {
      moduleBasePaths[moduleId] = normalizeBasePath(
        loaded.item.manifest.defaultBasePath,
      );
    }
  }

  p.log.warn("Applying Directus schema/seed for pending recipe…");
  const batch = await installModulesBatch({
    projectRoot: args.projectRoot,
    config: existing,
    plan: { modules: expanded.modules, blocks: expanded.blocks },
    moduleBasePaths,
    collectionPrefix: existing.collectionPrefix ?? "dkit_",
    framework: "next",
    index,
    registryRoot,
    existingConfig: existing,
    templateOverridesByModule: expanded.templateOverridesByModule,
    seedOverlays: recipe.seedOverlays,
    yes: Boolean(args.yes),
    seed,
    force: false,
    url: creds.url,
    token: creds.token,
    directusLicenseKey: args.directusLicenseKey,
    allowDisableMultilocale: Boolean(existing.multilocale),
    log: {
      step: (m) => p.log.step(m),
      info: (m) => p.log.info(m),
      warn: (m) => p.log.warn(m),
    },
  });

  writeProjectConfig(args.projectRoot, {
    ...batch.config,
    recipe: recipeId,
    recipePending: undefined,
  });

  p.outro(pc.green(`Recipe "${recipeId}" schema applied`));
}
