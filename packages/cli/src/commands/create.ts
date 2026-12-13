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
  type UiAdapter,
} from "@dkit/shared";
import { installRecipeProject } from "@dkit/install";
import { getDirectusCreds, upsertEnvLocal } from "@dkit/install/lib/env.js";
import {
  readProjectConfig,
  writeProjectConfig,
} from "@dkit/install/lib/write-files.js";
import {
  loadRegistryIndex,
  loadItem,
} from "@dkit/install/lib/registry.js";
import {
  expandRecipePlan,
  loadRecipe,
  recipeSupportsMultilocale,
} from "@dkit/install/lib/recipes.js";
import { installModulesBatch } from "@dkit/install/lib/install-batch.js";
import {
  DIRECTUS_COMPOSE_DEFAULT_URL,
  directusComposeExists,
  directusComposeInstructions,
} from "@dkit/install/lib/write-directus-compose.js";
import { ensurePremiumAccess } from "@dkit/install/lib/premium-fetch.js";
import { normalizeBasePath } from "@dkit/install/lib/routes.js";
import {
  railwaySetupNote,
  setupDirectus,
  type DirectusSetupMode,
} from "@dkit/install/lib/setup-directus.js";
import {
  DEFAULT_SHADCN_PRESET,
  SHADCN_PRESET_OPTIONS,
  resolveShadcnPreset,
} from "@dkit/install/lib/shadcn.js";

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
      "--preset <preset>",
      `shadcn preset: named style (${SHADCN_PRESET_OPTIONS.map((o) => o.value).join("|")}), create code, or ui.shadcn.com/init URL`,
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

        // shadcn style — --preset / recipe default / prompt / --yes fallback
        const recipePreset = recipe.manifest.shadcnPreset?.trim() || "";
        const resolvedPreset = resolveShadcnPreset({
          flag: opts.preset,
          fallback: recipePreset,
          yes: opts.yes,
        });
        let shadcnPreset: string;
        if ("needsPrompt" in resolvedPreset) {
          const pick = await p.select({
            message: "shadcn style (components install with this preset)",
            options: SHADCN_PRESET_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
              hint: "hint" in o ? (o.hint as string) : undefined,
            })),
            initialValue: resolvedPreset.initial as typeof DEFAULT_SHADCN_PRESET,
          });
          cancelIf(pick);
          shadcnPreset = pick as string;
        } else {
          shadcnPreset = resolvedPreset.preset;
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

        // Localization (applied inside installRecipeProject)
        let multilocale = false;
        let defaultLocale = "en-US";
        let locales: string[] = [defaultLocale];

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
        // Phase 2 — Directus host, then shared installRecipeProject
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

        try {
          const installed = await installRecipeProject({
            projectRoot,
            recipeId,
            url: creds?.url,
            token: creds?.token,
            preset: shadcnPreset,
            multilocales: multilocale,
            locales,
            defaultLocale,
            collectionPrefix,
            seed,
            force: opts.force !== false,
            scaffold: true,
            uiOnly: deferSchema,
            directusLicenseKey: opts.directusLicenseKey,
            onProgress: (ev) => {
              if (ev.step === "modules" || ev.step === "deps") {
                p.log.step(ev.message);
              } else {
                p.log.info(`[${ev.step}] ${ev.message}`);
              }
            },
          });

          const nextSteps = [
            `cd ${dirName}`,
            wroteCompose
              ? `docker compose -f docker/directus/compose.yaml up -d`
              : null,
            installed.deferredSchema
              ? wroteCompose
                ? `dkit create --continue --url http://localhost:8010 --token <token>`
                : `dkit create --continue --url <DIRECTUS_URL> --token <token>`
              : null,
            `pnpm dev  # or npm run dev`,
          ].filter(Boolean) as string[];

          p.note(nextSteps.join("\n"), "Next steps");
          p.outro(
            installed.deferredSchema
              ? pc.yellow("Project created (schema pending)")
              : pc.green(`Created ${recipeId} → ${dirName}`),
          );
        } catch (e) {
          p.cancel(e instanceof Error ? e.message : String(e));
          process.exit(1);
        }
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
