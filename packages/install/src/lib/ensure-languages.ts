import fs from "node:fs";
import path from "node:path";
import { readItems } from "@directus/sdk";
import {
  applyModule,
  isRestSchema,
  type DkitDirectusClient,
  type ModulePayload,
  type SeedBundle,
} from "@dkit/schema";
import { resolveProjectLocales, type DkitProjectConfig } from "@dkit/shared";
import { getBundledRegistryRoot } from "./paths.js";

/** Extract locale codes from Directus `languages` rows (order preserved, unique). */
export function localesFromLanguageRows(rows: unknown): string[] {
  if (!Array.isArray(rows)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const code = (row as { code?: unknown }).code;
    if (typeof code !== "string") continue;
    const trimmed = code.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * Read existing `languages.code` values from Directus (best-effort).
 * Used at init to prefill dkit.json — not on every add.
 */
export async function fetchDirectusLanguageLocales(
  client: DkitDirectusClient,
): Promise<string[] | null> {
  try {
    const rows = await client.request(
      readItems("languages" as never, {
        limit: -1,
        fields: ["code"] as never,
        sort: ["code"] as never,
      }),
    );
    const codes = localesFromLanguageRows(rows);
    return codes.length ? codes : null;
  } catch {
    return null;
  }
}

function languagesCoreDir(registryRoot?: string): string {
  return path.join(registryRoot ?? getBundledRegistryRoot(), "core", "languages");
}

const RTL_LANGS = new Set([
  "ar",
  "fa",
  "he",
  "ur",
  "ps",
  "sd",
  "yi",
  "ku",
  "dv",
]);

/** Human label for a BCP 47 code (fallback: the code itself). */
export function languageDisplayName(code: string): string {
  try {
    const base = code.split("-")[0] ?? code;
    const dn = new Intl.DisplayNames(["en"], { type: "language" });
    return dn.of(code) ?? dn.of(base) ?? code;
  } catch {
    return code;
  }
}

export function languageDirection(code: string): "ltr" | "rtl" {
  const base = (code.split("-")[0] ?? code).toLowerCase();
  return RTL_LANGS.has(base) ? "rtl" : "ltr";
}

/** Build Directus `languages` seed rows from project locale codes. */
export function buildLanguagesSeed(locales: string[]): SeedBundle {
  return {
    items: {
      languages: locales.map((code) => ({
        code,
        name: languageDisplayName(code),
        direction: languageDirection(code),
      })),
    },
  };
}

async function languagesRowCount(
  client: DkitDirectusClient,
): Promise<number | null> {
  try {
    const rows = await client.request(
      readItems("languages" as never, {
        limit: 1,
        fields: ["code"] as never,
      }),
    );
    if (!Array.isArray(rows)) return null;
    // limit 1 only tells us empty vs non-empty; treat any row as non-empty
    return rows.length === 0 ? 0 : 1;
  } catch {
    return null;
  }
}

/**
 * Ensure unprefixed `languages` collection when multilocale is on.
 * Language *rows* come from `dkit.json` locales — never the demo en-US/nl-NL pair.
 * Rows are seeded only when `--seed` or the collection is empty.
 */
export async function ensureLanguagesCollection(
  client: DkitDirectusClient,
  url: string,
  opts: {
    dryRun?: boolean;
    /** Explicit `dkit add --seed` */
    seed?: boolean;
    yes?: boolean;
    onLog?: (m: string) => void;
    registryRoot?: string;
    /** Project config — locales / defaultLocale drive the seed payload */
    config?: Pick<DkitProjectConfig, "defaultLocale" | "locales">;
    locales?: string[];
  } = {},
): Promise<void> {
  const dir = languagesCoreDir(opts.registryRoot);
  const snapshotPath = path.join(dir, "snapshot.json");
  const accessPath = path.join(dir, "policies.json");

  if (!fs.existsSync(snapshotPath)) {
    throw new Error(`Languages core snapshot missing at ${snapshotPath}`);
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
  if (!isRestSchema(snapshot)) {
    throw new Error("Languages core snapshot is not dkit.rest format");
  }

  const access = fs.existsSync(accessPath)
    ? JSON.parse(fs.readFileSync(accessPath, "utf8"))
    : undefined;

  const locales =
    opts.locales?.length
      ? opts.locales
      : resolveProjectLocales(opts.config ?? { defaultLocale: "en-US" });

  opts.onLog?.("Ensuring languages collection (multilocale)…");

  // Schema first (no seed) so we can probe row count.
  const schemaPayload: ModulePayload = {
    snapshot,
    access,
    collections: ["languages"],
  };

  const schemaResult = await applyModule(client, url, schemaPayload, {
    dryRun: opts.dryRun,
    seed: false,
    confirmReducedSafety: opts.yes,
    onLog: opts.onLog,
  });

  if (opts.dryRun) {
    for (const line of schemaResult.dryRunPlan) opts.onLog?.(line);
  }
  for (const w of schemaResult.warnings) opts.onLog?.(`warn: ${w}`);

  const explicitSeed = Boolean(opts.seed);
  let shouldSeed = explicitSeed;
  if (!shouldSeed && !opts.dryRun) {
    const count = await languagesRowCount(client);
    shouldSeed = count === 0;
    if (shouldSeed) {
      opts.onLog?.(
        `languages is empty — seeding ${locales.join(", ")} from dkit.json`,
      );
    } else if (count === null) {
      opts.onLog?.(
        "Could not read languages rows — skipping language seed (pass --seed to force)",
      );
    }
  } else if (explicitSeed) {
    opts.onLog?.(
      `Seeding languages from project locales: ${locales.join(", ")}`,
    );
  }

  if (!shouldSeed) return;

  const seed = buildLanguagesSeed(locales);
  // Seed only — re-applying the languages snapshot can try to ALTER the PK
  // `code` column (drop NOT NULL) on Directus 11/12 and fails.
  const seedResult = await applyModule(
    client,
    url,
    {
      seed,
      collections: ["languages"],
    },
    {
      dryRun: opts.dryRun,
      seed: true,
      confirmReducedSafety: opts.yes,
      onLog: opts.onLog,
    },
  );

  if (opts.dryRun) {
    for (const line of seedResult.dryRunPlan) opts.onLog?.(line);
  }
  for (const w of seedResult.warnings) opts.onLog?.(`warn: ${w}`);
}
