import { Command } from "commander";
import pc from "picocolors";
import path from "node:path";
import fs from "node:fs";
import { createTokenClient, detectDirectusVersion } from "@dkit/schema";
import { findProjectRoot } from "@dkit/install/lib/paths.js";
import { getDirectusCreds } from "@dkit/install/lib/env.js";
import {
  hasShadcnConfig,
  listInstalledShadcnComponents,
} from "@dkit/install/lib/shadcn.js";
import {
  ensurePackageDependency,
  readProjectConfig,
} from "@dkit/install/lib/write-files.js";

export function doctorCommand(): Command {
  return new Command("doctor")
    .description("Check project + Directus connectivity")
    .action(async () => {
      const projectRoot = findProjectRoot();
      const checks: Array<{ ok: boolean; label: string }> = [];

      checks.push({
        ok: fs.existsSync(path.join(projectRoot, "package.json")),
        label: "package.json",
      });
      const config = readProjectConfig(projectRoot);
      checks.push({
        ok: Boolean(config),
        label: "dkit.json",
      });
      checks.push({
        ok: ensurePackageDependency(projectRoot, "@directus/sdk"),
        label: "@directus/sdk installed",
      });

      if (config?.uiAdapter === "shadcn") {
        const shadcnOk = hasShadcnConfig(projectRoot);
        const count = listInstalledShadcnComponents(projectRoot).size;
        checks.push({
          ok: true,
          label: shadcnOk
            ? `shadcn configured (${count} ui component file(s))`
            : "shadcn not initialized yet (dkit add will auto-install)",
        });
      }

      if (config?.multilocale) {
        const libAlias = config.aliases?.lib ?? "@/lib/dkit";
        const localeRel = libAlias.replace(/^@\//, "src/") + "/locale.ts";
        const localeCandidates = [
          path.join(projectRoot, "lib/dkit/locale.ts"),
          path.join(projectRoot, "src/lib/dkit/locale.ts"),
          path.join(projectRoot, localeRel),
        ];
        const i18nCandidates = [
          path.join(projectRoot, "lib/dkit/i18n.ts"),
          path.join(projectRoot, "src/lib/dkit/i18n.ts"),
          path.join(projectRoot, localeRel.replace(/locale\.ts$/, "i18n.ts")),
        ];
        const hasLocale = localeCandidates.some((f) => fs.existsSync(f));
        const hasI18n = i18nCandidates.some((f) => fs.existsSync(f));
        checks.push({
          ok: hasLocale && hasI18n,
          label:
            hasLocale && hasI18n
              ? `multilocale on (default ${config.defaultLocale ?? "en-US"}, adapter ${config.localeAdapter ?? "none"})`
              : "multilocale on but lib/dkit/locale.ts or i18n.ts missing — re-run dkit add or init",
        });
        checks.push({
          ok: Boolean(config.collections?.languages),
          label: config.collections?.languages
            ? "languages collection mapped in dkit.json"
            : "languages not in collections map yet (add a multilocaled module)",
        });
      }

      const { url, token } = getDirectusCreds(projectRoot);
      checks.push({ ok: Boolean(url), label: "DIRECTUS_URL" });
      checks.push({ ok: Boolean(token), label: "DIRECTUS_TOKEN" });

      if (url && token) {
        try {
          const client = createTokenClient(url, token);
          const info = await detectDirectusVersion(client, url);
          checks.push({
            ok: info.supported,
            label: `Directus ${info.version} (supported ≥11)`,
          });
          checks.push({
            ok: info.supportsMergeMode,
            label: info.supportsMergeMode
              ? "schema merge mode (12.2+)"
              : "schema merge mode missing — use --yes for fallback",
          });
        } catch (e) {
          checks.push({
            ok: false,
            label: `Directus reachability: ${e instanceof Error ? e.message : e}`,
          });
        }
      } else if (!url) {
        checks.push({
          ok: false,
          label:
            "Tip: pnpm directus:up (in the dkit repo) starts a local Directus on :8010 (v11 → :8011)",
        });
      }

      console.log(pc.bold("\ndkit doctor\n"));
      for (const c of checks) {
        console.log(
          `${c.ok ? pc.green("✓") : pc.red("✗")} ${c.label}`,
        );
      }
      console.log();
      if (checks.some((c) => !c.ok)) process.exit(1);
    });
}
