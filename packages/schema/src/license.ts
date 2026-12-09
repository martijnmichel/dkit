import type { DkitDirectusClient } from "./client.js";
import { http } from "./http.js";
import { isRestSchema } from "./apply-rest.js";
import { detectDirectusVersion } from "./version.js";

/** Free Core tier collection cap (Directus 12+ without a license). */
export const DIRECTUS_CORE_COLLECTIONS_LIMIT = 25;

export const DIRECTUS_OIG_URL = "https://directus.com/oig";

export type DirectusLicenseInfo = {
  name: string;
  editable: boolean;
  status: string;
  source: string | null;
  collectionsLimit: number | null;
  flowsLimit: number | null;
  usage: {
    collections: number;
    flows: number;
    seats: number;
  };
};

export type CollectionHeadroom = {
  /** Directus major; headroom only applies on 12+. */
  major: number;
  /** False when major < 12 (no entitlement API). */
  applies: boolean;
  ok: boolean;
  limit: number | null;
  usage: number;
  /** Planned tables that do not already exist on the instance. */
  needed: number;
  projected: number;
  missing: string[];
  license: DirectusLicenseInfo | null;
};

function limitFromEntitlement(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return null;
    return value;
  }
  if (typeof value === "object" && value !== null && "limit" in value) {
    return limitFromEntitlement((value as { limit: unknown }).limit);
  }
  return null;
}

function parseLicensePayload(body: unknown): DirectusLicenseInfo | null {
  if (!body || typeof body !== "object") return null;
  const data = ((body as { data?: unknown }).data ?? body) as Record<
    string,
    unknown
  >;
  if (!data || typeof data !== "object") return null;

  const entitlements =
    data.entitlements && typeof data.entitlements === "object"
      ? (data.entitlements as Record<string, unknown>)
      : {};
  const usageRaw =
    data.usage && typeof data.usage === "object"
      ? (data.usage as Record<string, unknown>)
      : {};

  return {
    name: typeof data.name === "string" ? data.name : "unknown",
    editable: Boolean(data.editable),
    status: typeof data.status === "string" ? data.status : "unknown",
    source: typeof data.source === "string" ? data.source : null,
    collectionsLimit: limitFromEntitlement(entitlements.collections),
    flowsLimit: limitFromEntitlement(entitlements.flows),
    usage: {
      collections:
        typeof usageRaw.collections === "number" ? usageRaw.collections : 0,
      flows: typeof usageRaw.flows === "number" ? usageRaw.flows : 0,
      seats: typeof usageRaw.seats === "number" ? usageRaw.seats : 0,
    },
  };
}

/**
 * `GET /license` (Directus 12+). Returns null when the route is missing
 * (Directus 11) or the response is unreadable.
 */
export async function fetchDirectusLicense(
  client: DkitDirectusClient,
): Promise<DirectusLicenseInfo | null> {
  try {
    const body = await http(client, { path: "/license", method: "GET" });
    return parseLicensePayload(body);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/\b404\b|ROUTE_NOT_FOUND|doesn't exist/i.test(msg)) return null;
    throw err;
  }
}

/** Activate a new key when none is set (`POST /license`). */
export async function activateDirectusLicense(
  client: DkitDirectusClient,
  licenseKey: string,
): Promise<void> {
  const key = licenseKey.trim();
  if (!key) throw new Error("Directus license key is required.");
  await http(client, {
    path: "/license",
    method: "POST",
    body: { license_key: key },
  });
}

/** Replace an existing key (`PATCH /license`). */
export async function updateDirectusLicense(
  client: DkitDirectusClient,
  licenseKey: string,
): Promise<void> {
  const key = licenseKey.trim();
  if (!key) throw new Error("Directus license key is required.");
  await http(client, {
    path: "/license",
    method: "PATCH",
    body: { license_key: key },
  });
}

/**
 * Activate or update depending on whether a Studio-managed key is already set.
 * Throws when the license is env-managed (`editable: false`).
 */
export async function applyDirectusLicenseKey(
  client: DkitDirectusClient,
  licenseKey: string,
  current?: DirectusLicenseInfo | null,
): Promise<DirectusLicenseInfo> {
  const info = current ?? (await fetchDirectusLicense(client));
  if (!info) {
    throw new Error(
      "This Directus instance has no /license API (needs Directus 12+).",
    );
  }
  if (!info.editable) {
    throw new Error(
      "Directus license is managed via LICENSE_KEY / LICENSE_TOKEN in the environment. Set the key there and restart Directus (API activate is disabled).",
    );
  }
  // No Studio/env key yet (Core, source null) → POST; otherwise PATCH
  if (info.source == null) {
    try {
      await activateDirectusLicense(client, licenseKey);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/already activated/i.test(msg)) {
        await updateDirectusLicense(client, licenseKey);
      } else {
        throw err;
      }
    }
  } else {
    await updateDirectusLicense(client, licenseKey);
  }
  const next = await fetchDirectusLicense(client);
  if (!next) {
    throw new Error("License applied but GET /license returned nothing.");
  }
  return next;
}

/** User collections that count toward the Directus entitlement (tables only). */
export function countedTableNamesFromRestSchema(
  schema: unknown,
): string[] {
  if (!isRestSchema(schema)) return [];
  return countedTableNamesFromCollections(schema.collections);
}

export function countedTableNamesFromCollections(
  collections: Array<{ collection?: string; schema?: unknown }>,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const col of collections) {
    if (col.schema == null) continue;
    if (typeof col.collection !== "string" || !col.collection) continue;
    if (seen.has(col.collection)) continue;
    seen.add(col.collection);
    out.push(col.collection);
  }
  return out;
}

export async function listExistingCollectionNames(
  client: DkitDirectusClient,
): Promise<Set<string>> {
  const res = await http<
    Array<{ collection: string }> | { data?: Array<{ collection: string }> }
  >(client, { path: "/collections", method: "GET" });
  const list = Array.isArray(res) ? res : (res.data ?? []);
  return new Set(list.map((c) => c.collection));
}

/**
 * Compare planned user tables against Directus 12+ license headroom.
 * On Directus 11, `applies` is false and `ok` is always true.
 */
export async function checkCollectionHeadroom(
  client: DkitDirectusClient,
  url: string,
  plannedTables: string[],
): Promise<CollectionHeadroom> {
  const version = await detectDirectusVersion(client, url);
  if (version.major < 12) {
    return {
      major: version.major,
      applies: false,
      ok: true,
      limit: null,
      usage: 0,
      needed: 0,
      projected: 0,
      missing: [],
      license: null,
    };
  }

  const license = await fetchDirectusLicense(client);
  const existing = await listExistingCollectionNames(client);
  const missing = [
    ...new Set(plannedTables.filter((name) => name && !existing.has(name))),
  ];
  const usage = license?.usage.collections ?? 0;
  const limit = license?.collectionsLimit ?? null;
  const needed = missing.length;
  const projected = usage + needed;
  const ok = limit == null || projected <= limit;

  return {
    major: version.major,
    applies: true,
    ok,
    limit,
    usage,
    needed,
    projected,
    missing,
    license,
  };
}

export function formatCollectionHeadroomError(
  headroom: CollectionHeadroom,
): string {
  const limit =
    headroom.limit ?? DIRECTUS_CORE_COLLECTIONS_LIMIT;
  return [
    `Directus collections limit exceeded (need ${headroom.needed} new → ${headroom.projected}/${limit}).`,
    `Core allows ${DIRECTUS_CORE_COLLECTIONS_LIMIT} user collections (translations + junctions count; folders do not).`,
    `Add a Directus license (free Open Innovation Grant if eligible: ${DIRECTUS_OIG_URL}), or install without multilocales / fewer modules.`,
  ].join(" ");
}

/**
 * Prefix module table names the same way schema apply does.
 * `languages` is never prefixed (shared Directus languages collection).
 */
export function prefixCountedTables(
  logicalNames: string[],
  prefix: string,
): string[] {
  const p = prefix || "";
  if (!p) return [...logicalNames];
  return logicalNames.map((name) => {
    if (name === "languages") return name;
    return name.startsWith(p) ? name : `${p}${name}`;
  });
}

export function collectPlannedTablesFromSnapshots(
  snapshots: unknown[],
  opts?: { includeLanguages?: boolean; prefix?: string },
): string[] {
  const names = new Set<string>();
  for (const snap of snapshots) {
    for (const name of countedTableNamesFromRestSchema(snap)) {
      names.add(name);
    }
  }
  if (opts?.includeLanguages) names.add("languages");
  const list = [...names];
  return opts?.prefix != null
    ? prefixCountedTables(list, opts.prefix)
    : list;
}
