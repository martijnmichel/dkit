import fs from "node:fs";
import path from "node:path";
import type { RestClient } from "@directus/sdk";
import {
  applyModule,
  isRestSchema,
  type ModulePayload,
} from "@dkit/schema";
import { getBundledRegistryRoot } from "./paths.js";

function languagesCoreDir(registryRoot?: string): string {
  return path.join(registryRoot ?? getBundledRegistryRoot(), "core", "languages");
}

/** Ensure unprefixed `languages` collection + seed when multilocale is on. */
export async function ensureLanguagesCollection(
  client: RestClient<Record<string, unknown>>,
  url: string,
  opts: {
    dryRun?: boolean;
    seed?: boolean;
    yes?: boolean;
    onLog?: (m: string) => void;
    registryRoot?: string;
  } = {},
): Promise<void> {
  const dir = languagesCoreDir(opts.registryRoot);
  const snapshotPath = path.join(dir, "snapshot.json");
  const accessPath = path.join(dir, "policies.json");
  const seedPath = path.join(dir, "seed.json");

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
  const seed = fs.existsSync(seedPath)
    ? JSON.parse(fs.readFileSync(seedPath, "utf8"))
    : undefined;

  opts.onLog?.("Ensuring languages collection (multilocale)…");

  const payload: ModulePayload = {
    snapshot,
    access,
    seed,
    collections: ["languages"],
  };

  const result = await applyModule(client, url, payload, {
    dryRun: opts.dryRun,
    seed: opts.seed !== false,
    confirmReducedSafety: opts.yes,
    onLog: opts.onLog,
  });

  if (opts.dryRun) {
    for (const line of result.dryRunPlan) opts.onLog?.(line);
  }
  for (const w of result.warnings) opts.onLog?.(`warn: ${w}`);
}
