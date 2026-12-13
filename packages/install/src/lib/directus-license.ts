import * as p from "@clack/prompts";
import {
  applyDirectusLicenseKey,
  checkCollectionHeadroom,
  collectPlannedTablesFromSnapshots,
  countedTableNamesFromRestSchema,
  DIRECTUS_CORE_COLLECTIONS_LIMIT,
  DIRECTUS_OIG_URL,
  formatCollectionHeadroomError,
  type CollectionHeadroom,
  type DkitDirectusClient,
} from "@dkit/schema";
import type { DkitProjectConfig } from "@dkit/shared";
import type { LoadedModule } from "./registry.js";
import { resolveModuleArtifacts } from "./registry.js";

export type LicenseHeadroomResult = {
  ok: boolean;
  headroom: CollectionHeadroom;
  /** Caller should flip multilocale off and retry planning. */
  disableMultilocale?: boolean;
};

function cancelIf(value: unknown): asserts value is string | boolean {
  if (p.isCancel(value)) {
    p.cancel("Cancelled.");
    process.exit(0);
  }
}

export function resolveDirectusLicenseKeyFromEnv(
  flag?: string | null,
): string | undefined {
  const fromFlag = flag?.trim();
  if (fromFlag) return fromFlag;
  const fromDkit = process.env.DKIT_DIRECTUS_LICENSE_KEY?.trim();
  if (fromDkit) return fromDkit;
  const fromDirectus = process.env.DIRECTUS_LICENSE_KEY?.trim();
  if (fromDirectus) return fromDirectus;
  return undefined;
}

export function plannedTablesForModules(
  modules: LoadedModule[],
  config: DkitProjectConfig,
  collectionPrefix: string,
): string[] {
  const snapshots: unknown[] = [];
  for (const mod of modules) {
    const resolved = resolveModuleArtifacts(mod, config);
    if (resolved.snapshot) snapshots.push(resolved.snapshot);
  }
  return collectPlannedTablesFromSnapshots(snapshots, {
    includeLanguages: Boolean(config.multilocale),
    prefix: collectionPrefix,
  });
}

export function plannedTablesFromResolvedSnapshots(
  snapshots: unknown[],
  opts: { multilocale: boolean; prefix: string },
): string[] {
  return collectPlannedTablesFromSnapshots(snapshots, {
    includeLanguages: opts.multilocale,
    prefix: opts.prefix,
  });
}

/**
 * Ensure Directus 12+ collection headroom before schema apply.
 * May activate a license key from env/flag/prompt.
 */
export async function ensureCollectionHeadroom(opts: {
  client: DkitDirectusClient;
  url: string;
  plannedTables: string[];
  yes?: boolean;
  /** --directus-license-key / env */
  licenseKey?: string | null;
  /** Offer “continue without multilocales” when config.multilocale is on. */
  allowDisableMultilocale?: boolean;
  log?: {
    step?: (m: string) => void;
    info?: (m: string) => void;
    warn?: (m: string) => void;
  };
}): Promise<LicenseHeadroomResult> {
  let headroom = await checkCollectionHeadroom(
    opts.client,
    opts.url,
    opts.plannedTables,
  );

  if (!headroom.applies || headroom.ok) {
    if (headroom.applies && headroom.limit != null) {
      opts.log?.info?.(
        `Directus collections: ${headroom.usage}+${headroom.needed} → ${headroom.projected}/${headroom.limit}`,
      );
    }
    return { ok: true, headroom };
  }

  opts.log?.warn?.(
    `Directus collections short: need ${headroom.needed} new → ${headroom.projected}/${headroom.limit ?? DIRECTUS_CORE_COLLECTIONS_LIMIT} (Core max ${DIRECTUS_CORE_COLLECTIONS_LIMIT}).`,
  );

  const tryApplyKey = async (key: string): Promise<boolean> => {
    const spin = p.spinner();
    spin.start("Applying Directus license…");
    try {
      await applyDirectusLicenseKey(opts.client, key, headroom.license);
      spin.stop("Directus license applied");
    } catch (err) {
      spin.stop("License apply failed");
      opts.log?.warn?.(err instanceof Error ? err.message : String(err));
      return false;
    }
    headroom = await checkCollectionHeadroom(
      opts.client,
      opts.url,
      opts.plannedTables,
    );
    return headroom.ok;
  };

  const envKey = resolveDirectusLicenseKeyFromEnv(opts.licenseKey);
  if (envKey) {
    if (await tryApplyKey(envKey)) {
      return { ok: true, headroom };
    }
  }

  if (opts.yes) {
    return { ok: false, headroom };
  }

  const editable = headroom.license?.editable !== false;
  if (!editable) {
    p.note(
      [
        "This Directus license is managed via LICENSE_KEY / LICENSE_TOKEN in the environment.",
        "Set a higher-limit key there, restart Directus, then re-run.",
        `Free Open Innovation Grant (if eligible): ${DIRECTUS_OIG_URL}`,
      ].join("\n"),
      "Directus license",
    );
  } else {
    p.note(
      [
        `Install needs ~${headroom.projected} collections; limit is ${headroom.limit ?? DIRECTUS_CORE_COLLECTIONS_LIMIT}.`,
        `Get a free Open Innovation Grant key (eligible teams): ${DIRECTUS_OIG_URL}`,
        "Or use a Team / paid Directus license.",
      ].join("\n"),
      "Directus license required",
    );
  }

  const options: Array<{ value: string; label: string; hint?: string }> = [];
  if (editable) {
    options.push({
      value: "enter",
      label: "Enter a Directus license key",
      hint: "Activates via API",
    });
  }
  if (opts.allowDisableMultilocale) {
    options.push({
      value: "no-ml",
      label: "Continue without multilocales",
      hint: "Fewer collections (fits Core)",
    });
  }
  options.push({ value: "abort", label: "Cancel install" });

  const choice = await p.select({
    message: "How do you want to proceed?",
    options,
  });
  cancelIf(choice);

  if (choice === "no-ml") {
    return { ok: false, headroom, disableMultilocale: true };
  }
  if (choice === "abort") {
    return { ok: false, headroom };
  }

  const entered = await p.password({
    message: "Directus license key",
    validate: (v) => (!v?.trim() ? "Key is required" : undefined),
  });
  cancelIf(entered);

  if (await tryApplyKey(String(entered))) {
    return { ok: true, headroom };
  }

  return { ok: false, headroom };
}

export function throwIfNoHeadroom(headroom: CollectionHeadroom): never {
  throw new Error(formatCollectionHeadroomError(headroom));
}

/** Convenience for logging planned table counts from raw snapshots. */
export function countPlannedTables(snapshot: unknown): number {
  return countedTableNamesFromRestSchema(snapshot).length;
}
