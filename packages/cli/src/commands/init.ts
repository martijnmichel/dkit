import { Command } from "commander";
import * as p from "@clack/prompts";
import pc from "picocolors";
import path from "node:path";
import fs from "node:fs";
import {
  DEFAULT_PROJECT_CONFIG,
  DkitProjectConfigSchema,
  normalizeCollectionPrefix,
  parseLocalesList,
  resolveProjectLocales,
  type Framework,
  type LocaleAdapter,
  type UiAdapter,
} from "@dkit/shared";
import { createAuthClient, createTokenClient } from "@dkit/schema";
import { getDirectusCreds, upsertEnvLocal } from "@dkit/install/lib/env.js";
import {
  assertPublicFramework,
  detectFramework,
  isPublicFramework,
  isScaffoldableDir,
  NUXT_UNAVAILABLE,
} from "@dkit/install/lib/framework.js";
import {
  detectLocaleAdapters,
  detectNextIntlLocales,
} from "@dkit/install/lib/locale-detect.js";
import { fetchDirectusLanguageLocales } from "@dkit/install/lib/ensure-languages.js";
import {
  canScaffoldNextIntl,
  detectNextIntlSetup,
  ensureLocaleRuntime,
} from "@dkit/install/lib/locale-setup.js";
import { scaffoldFrameworkApp } from "@dkit/install/lib/scaffold.js";
import {
  writeClientHelper,
  writePathHelpers,
  writeQueryHelpers,
  writeProjectConfig,
} from "@dkit/install/lib/write-files.js";
import { writeLocaleBridge } from "@dkit/install/lib/write-locale.js";
import { installDependency } from "@dkit/install/lib/install-dep.js";
import { writeSharedUi } from "@dkit/install/lib/write-shared-ui.js";
import {
  promptAfterRailwayFailure,
  railwaySetupNote,
  setupDirectus,
  type DirectusSetupMode,
} from "@dkit/install/lib/setup-directus.js";
import {
  DEFAULT_SHADCN_PRESET,
  SHADCN_PRESET_OPTIONS,
  ensureShadcnInitialized,
  resolveShadcnPreset,
} from "@dkit/install/lib/shadcn.js";

function cancelIf(value: unknown): asserts value is string {
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(0);
  }
}

function cancelIfAny(value: unknown): asserts value is Exclude<typeof value, symbol> {
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(0);
  }
}

export function initCommand(): Command {
  return new Command("init")
    .description(
      "Initialize dkit. Auto-detects Next.js, or scaffolds a new app if the folder is empty.",
    )
    .option("--url <url>", "Prefill Directus URL")
    .option(
      "--token <token>",
      "Prefill static admin token (skips token prompt with --yes)",
    )
    .option("--framework <name>", "Force framework (next); skips detect")
    .option(
      "--ui <adapter>",
      "UI kit: shadcn (shadcn/ui) | minimal",
    )
    .option(
      "--shadcn-preset <preset>",
      `shadcn preset: named style (${SHADCN_PRESET_OPTIONS.map((o) => o.value).join("|")}), create code, or ui.shadcn.com/init URL`,
    )
    .option(
      "--multilocale",
      "Enable Directus content translations (install-time overlays)",
    )
    .option(
      "--locale-adapter <name>",
      "Locale bridge: none | next-intl | i18next | custom",
    )
    .option(
      "--default-locale <code>",
      "Default content locale (languages.code); with --yes",
    )
    .option(
      "--locales <list>",
      "Comma-separated content locales for languages + next-intl; with --yes",
    )
    .option(
      "--yes",
      "Non-interactive: require --url/--token, or --local / --railway",
    )
    .option(
      "--directus-compose",
      "Write local Directus docker compose (docker/directus/compose.yaml)",
    )
    .option(
      "--railway",
      "Provision Directus on Railway before init (same as dkit setup --railway)",
    )
    .action(
      async (opts: {
        url?: string;
        token?: string;
        framework?: string;
        ui?: string;
        multilocale?: boolean;
        localeAdapter?: string;
        defaultLocale?: string;
        locales?: string;
        yes?: boolean;
        directusCompose?: boolean;
        railway?: boolean;
        shadcnPreset?: string;
      }) => {
        p.intro(pc.bgCyan(pc.black(" dkit init ")));

        // Prefer cwd so empty folders don't resolve to a parent monorepo
        let projectRoot = process.cwd();
        const existing = getDirectusCreds(projectRoot);

        // —— Framework: detect, scaffold, or ask ——
        const framework = await resolveFramework(projectRoot, opts);
        // Scaffold may have created package.json in place
        projectRoot = process.cwd();

        const pkgPath = path.join(projectRoot, "package.json");
        if (!fs.existsSync(pkgPath)) {
          p.cancel(
            "No package.json found. Scaffold a Next.js app first, or run init in a project folder.",
          );
          process.exit(1);
        }

        const sdkInstall = installDependency(projectRoot, "@directus/sdk");
        if (sdkInstall.ok && !sdkInstall.skipped) {
          p.log.step("installed @directus/sdk");
        } else if (!sdkInstall.ok) {
          p.log.warn(
            `Could not install @directus/sdk — run: ${sdkInstall.command || "pnpm add @directus/sdk"}`,
          );
        }

        // —— Directus source (same choices as create / setup) ——
        if (opts.directusCompose && opts.railway) {
          p.cancel("Pass only one of --directus-compose or --railway");
          process.exit(1);
        }

        let setupMode: DirectusSetupMode | null = null;
        if (opts.directusCompose) setupMode = "local";
        else if (opts.railway) setupMode = "railway";
        else if (opts.url && opts.token) setupMode = "existing";
        else if (opts.yes && (existing.url || existing.token)) {
          setupMode = "existing";
        } else if (!opts.yes) {
          const hasCreds = Boolean(existing.url && existing.token);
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
                label: hasCreds
                  ? "Use existing URL / token"
                  : "I already have a Directus URL",
                hint: hasCreds
                  ? "from .env.local / flags"
                  : "paste URL + static admin token",
              },
            ],
            initialValue: hasCreds ? "existing" : "local",
          });
          cancelIfAny(pick);
          setupMode = pick as DirectusSetupMode;
        }

        let provisionedUrl: string | undefined;
        let provisionedToken: string | undefined;
        let wroteCompose = false;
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
            p.note(local.instructions, "Directus");
          } catch (e) {
            p.cancel(e instanceof Error ? e.message : String(e));
            process.exit(1);
          }
        } else if (setupMode === "railway") {
          try {
            const hosted = await setupDirectus({
              projectRoot,
              mode: "railway",
              yes: opts.yes,
              writeEnv: true,
            });
            if (hosted.mode !== "railway") {
              throw new Error("Expected Railway Directus setup");
            }
            p.note(railwaySetupNote(hosted), "Directus (Railway)");
            provisionedUrl = hosted.url;
            provisionedToken = hosted.token;
          } catch (e) {
            const fallback = await promptAfterRailwayFailure({
              projectRoot,
              yes: opts.yes,
              error: e,
            });
            if (fallback.kind === "compose") {
              wroteCompose = true;
            } else if (fallback.kind === "skip") {
              p.cancel(
                "Directus is required for dkit init. Re-run with compose, Railway, or --url/--token.",
              );
              process.exit(1);
            }
            // "existing" → interactive URL/token wizard below
          }
        }

        // —— Non-interactive CI path ——
        if (opts.yes) {
          const url = provisionedUrl ?? opts.url ?? existing.url;
          const token = provisionedToken ?? opts.token ?? existing.token;
          if (!url || !token) {
            p.cancel(
              "Non-interactive init needs --url and --token, or --railway (or env).",
            );
            process.exit(1);
          }
          const localeAdapter =
            parseLocaleAdapterFlag(opts.localeAdapter) ?? "none";
          const multilocale = Boolean(opts.multilocale);
          const detectedLocales = detectNextIntlLocales(projectRoot);
          const fromFlag = parseLocalesList(opts.locales);
          let fromDirectus: string[] | null = null;
          if (multilocale && !fromFlag.length) {
            fromDirectus = await fetchDirectusLanguageLocales(
              createTokenClient(url, token),
            );
          }
          const defaultLocale =
            opts.defaultLocale?.trim() ||
            fromDirectus?.[0] ||
            detectedLocales?.defaultLocale ||
            "en-US";
          const locales = multilocale
            ? resolveProjectLocales({
                defaultLocale,
                locales: fromFlag.length
                  ? fromFlag
                  : (fromDirectus ??
                    detectedLocales?.locales ??
                    [defaultLocale]),
              })
            : [defaultLocale];
          const uiAdapter = parseUiAdapterFlag(opts.ui) ?? "shadcn";
          const yesPreset =
            uiAdapter === "shadcn"
              ? (() => {
                  const r = resolveShadcnPreset({
                    flag: opts.shadcnPreset,
                    yes: true,
                  });
                  return r.mode === "preset"
                    ? { preset: r.preset, initMode: "preset" as const }
                    : {
                        preset: DEFAULT_SHADCN_PRESET,
                        initMode: "defaults" as const,
                      };
                })()
              : undefined;
          await finishInit({
            projectRoot,
            url,
            token,
            framework,
            uiAdapter,
            shadcnPreset: yesPreset?.preset,
            shadcnInitMode: yesPreset?.initMode,
            collectionPrefix: "dkit_",
            multilocale,
            defaultLocale,
            locales,
            localeAdapter,
            // Non-interactive: scaffold when possible; otherwise install-only.
            scaffoldLocale:
              multilocale &&
              localeAdapter === "next-intl" &&
              canScaffoldNextIntl(projectRoot),
          });
          return;
        }

        // —— Interactive wizard (URL / token) ——
        let url: string;
        let finalToken: string;

        if (provisionedUrl && provisionedToken) {
          url = provisionedUrl;
          finalToken = provisionedToken;
        } else {
          if (wroteCompose) {
            p.log.info(
              "Start Directus, then paste URL + static token (User → Token).",
            );
          }
          const urlEntered = await p.text({
            message: "Directus URL",
            placeholder: "http://localhost:8010",
            initialValue:
              opts.url ?? existing.url ?? "http://localhost:8010",
            validate: (v) => (!v?.trim() ? "URL is required" : undefined),
          });
          cancelIf(urlEntered);
          url = urlEntered;

          const method = await p.select({
            message: "How do you want to authenticate for installs?",
            options: [
              {
                value: "token",
                label: "Static admin token",
                hint: "recommended",
              },
              {
                value: "password",
                label: "Email + password",
                hint: "then paste a static token",
              },
            ],
            initialValue: "token",
          });
          cancelIf(method);

          if (method === "password") {
            const email = await p.text({
              message: "Admin email",
              initialValue: "admin@example.com",
              validate: (v) => (!v?.trim() ? "Required" : undefined),
            });
            cancelIf(email);
            const password = await p.password({
              message: "Admin password",
              validate: (v) => (!v ? "Required" : undefined),
            });
            cancelIf(password);

            const spin = p.spinner();
            spin.start("Logging in…");
            try {
              const client = createAuthClient(url.trim());
              await (
                client as { login: (e: string, pw: string) => Promise<unknown> }
              ).login(email.trim(), password);
              spin.stop("Login OK");
              p.log.info(
                "Create a static token in Directus (User → Token) and paste it next — needed for CI and re-runs.",
              );
            } catch (e) {
              spin.stop("Login failed");
              p.cancel(e instanceof Error ? e.message : String(e));
              process.exit(1);
            }
          }

          let token: string | undefined;
          const knownToken = opts.token ?? existing.token;
          if (knownToken) {
            const reuse = await p.confirm({
              message: opts.token
                ? "Use the token from --token?"
                : "Use existing DIRECTUS_TOKEN from env / .env.local?",
              initialValue: true,
            });
            cancelIfAny(reuse);
            if (reuse) token = knownToken;
          }
          if (!token) {
            const entered = await p.password({
              message: "Static admin token",
              validate: (v) => (!v ? "Token is required" : undefined),
            });
            cancelIf(entered);
            token = entered;
          }
          finalToken = token;
        }

        const prefixAnswer = await p.text({
          message: "Default collection name prefix",
          placeholder: "dkit_",
          initialValue: "dkit_",
          validate: (v) => {
            if (v === undefined) return "Required (use empty for none)";
            return undefined;
          },
        });
        cancelIf(prefixAnswer);

        const uiFromFlag = parseUiAdapterFlag(opts.ui);
        let uiAdapter: UiAdapter = uiFromFlag ?? "shadcn";
        if (!uiFromFlag) {
          const uiPick = await p.select({
            message: "UI kit (how components bind to your design system)",
            options: [
              {
                value: "shadcn" as const,
                label: "shadcn (shadcn/ui components)",
                hint: "recommended — auto-installs missing UI components on add",
              },
              {
                value: "minimal" as const,
                label: "Minimal",
                hint: "semantic HTML + dkit-prose / dkit-card",
              },
            ],
            initialValue: "shadcn" as UiAdapter,
          });
          cancelIf(uiPick);
          uiAdapter = uiPick;
        }

        let shadcnPreset: string | undefined;
        let shadcnInitMode: "preset" | "defaults" | "interactive" | undefined;
        if (uiAdapter === "shadcn") {
          const resolved = resolveShadcnPreset({
            flag: opts.shadcnPreset,
            yes: opts.yes,
          });
          if (resolved.mode === "preset") {
            shadcnPreset = resolved.preset;
            shadcnInitMode = "preset";
            p.log.info(`shadcn preset: ${shadcnPreset}`);
          } else if (resolved.mode === "defaults") {
            shadcnPreset = DEFAULT_SHADCN_PRESET;
            shadcnInitMode = "defaults";
            p.log.info("shadcn: init --defaults");
          } else {
            shadcnInitMode = "interactive";
            p.log.info("shadcn: interactive init");
          }
        }

        const multilocalePick =
          opts.multilocale === true
            ? true
            : await p.confirm({
                message:
                  "Enable multilocales? (Directus content translations on install)",
                initialValue: false,
              });
        cancelIfAny(multilocalePick);
        const multilocale = Boolean(multilocalePick);

        let defaultLocale = "en-US";
        let locales: string[] = [defaultLocale];
        let localeAdapter: LocaleAdapter =
          parseLocaleAdapterFlag(opts.localeAdapter) ?? "none";
        let scaffoldLocale = false;

        if (multilocale) {
          const detectedLocales = detectNextIntlLocales(projectRoot);
          let fromDirectus: string[] | null = null;
          const spinLang = p.spinner();
          spinLang.start("Checking Directus languages…");
          fromDirectus = await fetchDirectusLanguageLocales(
            createTokenClient(url.trim(), finalToken),
          );
          if (fromDirectus?.length) {
            spinLang.stop(
              `Found languages in Directus: ${fromDirectus.join(", ")}`,
            );
          } else {
            spinLang.stop("No languages collection rows yet (or not readable)");
          }

          const localeAnswer = await p.text({
            message: "Default content locale (languages.code)",
            initialValue:
              opts.defaultLocale?.trim() ||
              fromDirectus?.[0] ||
              detectedLocales?.defaultLocale ||
              "en-US",
            validate: (v) =>
              !v?.trim() ? "Locale code is required" : undefined,
          });
          cancelIf(localeAnswer);
          defaultLocale = localeAnswer.trim();

          const localesPrefill =
            opts.locales?.trim() ||
            fromDirectus?.join(", ") ||
            detectedLocales?.locales?.join(", ") ||
            defaultLocale;
          const localesAnswer = await p.text({
            message: "Content locales (comma-separated)",
            initialValue: localesPrefill,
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

          if (!opts.localeAdapter) {
            const detected = detectLocaleAdapters(projectRoot);
            const initial: LocaleAdapter =
              detected.length === 1 ? detected[0]! : "none";
            const adapterPick = await p.select({
              message: "Locale bridge (how services resolve the request locale)",
              options: [
                {
                  value: "none" as const,
                  label: "None",
                  hint: "always use defaultLocale",
                },
                {
                  value: "next-intl" as const,
                  label: "next-intl",
                  hint: detected.includes("next-intl")
                    ? "detected"
                    : "getLocale() from next-intl/server",
                },
                {
                  value: "i18next" as const,
                  label: "i18next",
                  hint: detected.includes("i18next")
                    ? "detected"
                    : "stub — wire cookie/header yourself",
                },
                {
                  value: "custom" as const,
                  label: "Custom",
                  hint: "editable stub in lib/dkit/locale.ts",
                },
              ],
              initialValue: initial,
            });
            cancelIf(adapterPick);
            localeAdapter = adapterPick;
          }

          if (localeAdapter === "next-intl" && framework === "next") {
            if (detectNextIntlSetup(projectRoot)) {
              p.log.step("next-intl already set up — will ensure package only");
            } else if (canScaffoldNextIntl(projectRoot)) {
              const setupPick = await p.confirm({
                message:
                  "Scaffold next-intl? (middleware, i18n/, app/[locale], next.config plugin)",
                initialValue: true,
              });
              cancelIfAny(setupPick);
              scaffoldLocale = Boolean(setupPick);
              if (!scaffoldLocale) {
                p.log.info("Will install next-intl only — wire routing yourself later");
              }
            } else {
              p.log.warn(
                "Cannot auto-scaffold next-intl here (middleware conflict or no App Router) — will install the package only",
              );
            }
          }
        }

        await finishInit({
          projectRoot,
          url: url.trim(),
          token: finalToken,
          framework,
          uiAdapter,
          shadcnPreset,
          shadcnInitMode,
          collectionPrefix: normalizeCollectionPrefix(prefixAnswer),
          multilocale,
          defaultLocale,
          locales,
          localeAdapter,
          scaffoldLocale,
        });
      },
    );
}

function parseUiAdapterFlag(raw?: string): UiAdapter | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (v === "shadcn" || v === "minimal") return v;
  p.cancel(`Unknown --ui "${raw}". Use shadcn or minimal.`);
  process.exit(1);
}

function parseLocaleAdapterFlag(raw?: string): LocaleAdapter | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (
    v === "none" ||
    v === "next-intl" ||
    v === "i18next" ||
    v === "custom"
  ) {
    return v;
  }
  p.cancel(
    `Unknown --locale-adapter "${raw}". Use none, next-intl, i18next, or custom.`,
  );
  process.exit(1);
}

async function resolveFramework(
  projectRoot: string,
  opts: { framework?: string; yes?: boolean },
): Promise<"next"> {
  const forced = parseFrameworkFlag(opts.framework);
  if (forced) {
    try {
      assertPublicFramework(forced);
    } catch (e) {
      p.cancel(e instanceof Error ? e.message : String(e));
      process.exit(1);
    }
    p.log.step(`Framework: ${forced} (--framework)`);
    if (
      isScaffoldableDir(projectRoot) &&
      !fs.existsSync(path.join(projectRoot, "package.json"))
    ) {
      await runScaffold(projectRoot, forced, opts.yes);
    }
    return forced;
  }

  const detected = detectFramework(projectRoot);
  if (detected.framework) {
    if (!isPublicFramework(detected.framework)) {
      p.cancel(
        detected.framework === "nuxt"
          ? NUXT_UNAVAILABLE
          : `Detected ${detected.framework}, which is not available yet. Use Next.js.`,
      );
      process.exit(1);
    }
    p.log.step(
      `Detected ${detected.framework} (${detected.reasons.join(", ")})`,
    );
    return detected.framework;
  }

  // Empty / scaffoldable folder → create Next
  if (isScaffoldableDir(projectRoot)) {
    if (opts.yes) {
      p.cancel(
        "Empty project: pass --framework next with --yes to scaffold, or create the app first.",
      );
      process.exit(1);
    }

    p.log.info("No Next.js app detected — this folder looks empty.");
    const pick = await p.select({
      message: "Create a new project?",
      options: [
        { value: "next", label: "Next.js (create-next-app defaults)" },
        // { value: "nuxt", label: "Nuxt 3 (nuxi init defaults)" },
      ],
      initialValue: "next" as const,
    });
    cancelIf(pick);
    await runScaffold(projectRoot, pick, false);
    return pick;
  }

  // Existing non-empty project without clear framework
  if (opts.yes) {
    p.log.warn(
      "Could not detect framework — defaulting to next. Pass --framework next to override.",
    );
    return "next";
  }

  const pick = await p.select({
    message: "Which frontend framework? (could not auto-detect)",
    options: [
      { value: "next", label: "Next.js (App Router)" },
      // { value: "nuxt", label: "Nuxt 3" },
    ],
    initialValue: "next" as const,
  });
  cancelIf(pick);
  return pick;
}

async function runScaffold(
  projectRoot: string,
  framework: "next" | "nuxt",
  quiet?: boolean,
): Promise<void> {
  const spin = p.spinner();
  if (!quiet) {
    spin.start(
      framework === "next"
        ? "Creating Next.js app…"
        : "Creating Nuxt app…",
    );
  }
  const result = scaffoldFrameworkApp(projectRoot, framework);
  if (!result.ok) {
    if (!quiet) spin.stop("Scaffold failed");
    p.cancel(result.error ?? "Scaffold failed");
    process.exit(1);
  }
  if (!quiet) {
    spin.stop(
      framework === "next" ? "Next.js project created" : "Nuxt project created",
    );
  }
}

function parseFrameworkFlag(value?: string): "next" | "nuxt" | null {
  if (!value) return null;
  if (value === "next" || value === "nuxt") return value;
  p.cancel(`Unknown framework "${value}". Use next.`);
  process.exit(1);
}

async function finishInit(args: {
  projectRoot: string;
  url: string;
  token: string;
  framework: Framework;
  uiAdapter: UiAdapter;
  /** Named/opaque preset stored in dkit.json when known. */
  shadcnPreset?: string;
  /** How to run `shadcn init` now (not deferred to first add). */
  shadcnInitMode?: "preset" | "defaults" | "interactive";
  collectionPrefix: string;
  multilocale: boolean;
  defaultLocale: string;
  locales: string[];
  localeAdapter: LocaleAdapter;
  /** When true, scaffold next-intl App Router wiring if safe. */
  scaffoldLocale?: boolean;
}): Promise<void> {
  try {
    assertPublicFramework(args.framework);
  } catch (e) {
    p.cancel(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }

  const spin = p.spinner();
  spin.start("Checking Directus credentials…");
  const client = createTokenClient(args.url, args.token);
  try {
    await client.request(() => ({
      path: "/users/me",
      method: "GET",
      params: { fields: ["id", "email"] },
    }));
    spin.stop("Authenticated");
  } catch (e) {
    spin.stop("Auth failed");
    p.cancel(
      `Could not authenticate against ${args.url}.\n${e instanceof Error ? e.message : e}`,
    );
    process.exit(1);
  }

  upsertEnvLocal(args.projectRoot, {
    DIRECTUS_URL: args.url,
    DIRECTUS_TOKEN: args.token,
  });

  const locales = args.multilocale
    ? resolveProjectLocales({
        defaultLocale: args.defaultLocale,
        locales: args.locales,
      })
    : undefined;

  const config = DkitProjectConfigSchema.parse({
    ...DEFAULT_PROJECT_CONFIG,
    framework: args.framework,
    uiAdapter: args.uiAdapter,
    ...(args.uiAdapter === "shadcn" && args.shadcnPreset
      ? { shadcnPreset: args.shadcnPreset }
      : {}),
    collectionPrefix: args.collectionPrefix,
    multilocale: args.multilocale,
    defaultLocale: args.defaultLocale,
    ...(locales ? { locales } : {}),
    localeAdapter: args.localeAdapter,
    ...(args.multilocale ? { localeFolder: "[locale]" } : {}),
    aliases:
      args.framework === "nuxt"
        ? { components: "@/components/dkit", lib: "@/lib/dkit" }
        : DEFAULT_PROJECT_CONFIG.aliases,
  });
  writeProjectConfig(args.projectRoot, config);
  const clientFile = writeClientHelper(args.projectRoot, config);
  writeQueryHelpers(args.projectRoot, config);
  writePathHelpers(args.projectRoot, config);
  const localeFile = writeLocaleBridge(args.projectRoot, config);

  if (args.uiAdapter === "shadcn") {
    const initMode =
      args.shadcnInitMode ??
      (args.shadcnPreset ? "preset" : "defaults");
    const shadcn = ensureShadcnInitialized(
      args.projectRoot,
      args.framework,
      (m) => p.log.step(m),
      {
        preset: args.shadcnPreset,
        initMode,
      },
    );
    if (!shadcn.ok) {
      p.cancel(shadcn.error ?? "shadcn init failed");
      process.exit(1);
    }
  }

  const localeRuntimeNotes: string[] = [];
  if (
    args.multilocale &&
    (args.localeAdapter === "next-intl" || args.localeAdapter === "i18next")
  ) {
    const spinLocale = p.spinner();
    spinLocale.start(
      args.localeAdapter === "next-intl"
        ? args.scaffoldLocale
          ? "Installing next-intl + scaffolding…"
          : "Installing next-intl…"
        : "Installing i18next…",
    );
    const runtime = ensureLocaleRuntime(args.projectRoot, {
      adapter: args.localeAdapter,
      defaultLocale: args.defaultLocale,
      locales,
      scaffold: Boolean(args.scaffoldLocale),
    });
    spinLocale.stop(
      runtime.scaffolded
        ? "next-intl installed + scaffolded"
        : runtime.notes[0] ?? "Locale package ready",
    );
    localeRuntimeNotes.push(...runtime.notes);

    if (args.localeAdapter === "next-intl") {
      const switcher = writeSharedUi(args.projectRoot, "locale-switcher", config);
      localeRuntimeNotes.push(
        `Shared UI: ${path.relative(args.projectRoot, switcher)}`,
      );
    }
  }

  const uiHint =
    args.uiAdapter === "shadcn"
      ? args.framework === "nuxt"
        ? "UI kit shadcn: missing shadcn-vue components install on dkit add."
        : args.shadcnPreset
          ? `UI kit shadcn (${args.shadcnPreset}): theme applied; components install on dkit add.`
          : "UI kit shadcn: theme applied; missing components install on dkit add."
      : "Minimal kit: semantic HTML + dkit-prose / dkit-card (blocks fall back if they only ship shadcn).";

  const localeLines = args.multilocale
    ? [
        `Locales:   on (${(locales ?? [args.defaultLocale]).join(", ")}; default ${args.defaultLocale}; adapter ${args.localeAdapter}; folder [locale])`,
        `Locale:    ${localeFile}`,
        ...localeRuntimeNotes.map((n) => `          ${n}`),
      ]
    : [`Locales:   off`];

  p.note(
    [
      `Framework: ${args.framework}`,
      `UI kit:    ${args.uiAdapter}${
        args.uiAdapter === "shadcn" && args.shadcnPreset
          ? ` (${args.shadcnPreset})`
          : ""
      }`,
      `Prefix:    ${args.collectionPrefix || "(none)"}`,
      ...localeLines,
      `Config:    ${path.join(args.projectRoot, "dkit.json")}`,
      `Env:       ${path.join(args.projectRoot, ".env.local")}`,
      `Client:    ${clientFile}`,
      "",
      uiHint,
      "",
      "Next:  dkit add blog --seed",
      "Tips:  dkit list · dkit doctor",
      "Note:  add always asks for route base path when the module needs one.",
      "Warn:  back up Directus (or use staging) before applying modules.",
    ].join("\n"),
    "Initialized",
  );
  p.outro(pc.green("Done"));
}
