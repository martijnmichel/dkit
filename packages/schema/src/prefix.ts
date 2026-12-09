import {
  normalizeCollectionPrefix,
  prefixedCollection,
} from "@dkit/shared";
import type { RestSchema } from "./apply-rest.js";
import type {
  FlowsBundle,
  PolicyBundle,
  SeedBundle,
} from "./types.js";

export function applyCollectionPrefixToRestSchema(
  schema: RestSchema,
  prefix: string,
): RestSchema {
  const p = normalizeCollectionPrefix(prefix);
  if (!p) return schema;

  const rename = (name: string) => prefixedCollection(name, p);

  return {
    ...schema,
    collections: schema.collections.map((col) => ({
      ...col,
      collection: rename(col.collection),
      meta: col.meta
        ? {
            ...col.meta,
            // Folder groups reference another collection name
            group:
              typeof col.meta.group === "string" && col.meta.group
                ? rename(col.meta.group)
                : col.meta.group,
          }
        : col.meta,
      fields: col.fields?.map((field) => {
        // relation-ish string fields that point at collection names are rare in field defs;
        // M2A one_allowed_collections live on relations.meta
        return field;
      }),
    })),
    relations: (schema.relations ?? []).map((rel) => ({
      ...rel,
      collection: rename(rel.collection),
      related_collection: rel.related_collection
        ? rename(rel.related_collection)
        : null,
      meta: rel.meta
        ? {
            ...rel.meta,
            many_collection: rel.meta.many_collection
              ? rename(String(rel.meta.many_collection))
              : rel.meta.many_collection,
            one_collection: rel.meta.one_collection
              ? rename(String(rel.meta.one_collection))
              : rel.meta.one_collection,
            one_allowed_collections: Array.isArray(
              rel.meta.one_allowed_collections,
            )
              ? (rel.meta.one_allowed_collections as string[]).map(rename)
              : rel.meta.one_allowed_collections,
          }
        : rel.meta,
      schema: rel.schema,
    })),
  };
}

export function applyCollectionPrefixToAccess(
  access: PolicyBundle,
  prefix: string,
): PolicyBundle {
  const p = normalizeCollectionPrefix(prefix);
  if (!p) return access;
  const rename = (name: string) => prefixedCollection(name, p);

  return {
    ...access,
    permissions: (access.permissions ?? []).map((perm) => ({
      ...perm,
      collection: rename(perm.collection),
    })),
  };
}

export function applyCollectionPrefixToFlows(
  flows: FlowsBundle,
  prefix: string,
): FlowsBundle {
  const p = normalizeCollectionPrefix(prefix);
  if (!p) return flows;
  const rename = (name: string) => prefixedCollection(name, p);

  return {
    ...flows,
    flows: (flows.flows ?? []).map((flow) => {
      const options = { ...(flow.options ?? {}) };
      if (Array.isArray(options.collections)) {
        options.collections = (options.collections as string[]).map(rename);
      }
      return { ...flow, options };
    }),
  };
}

export function applyCollectionPrefixToSeed(
  seed: SeedBundle,
  prefix: string,
): SeedBundle {
  const p = normalizeCollectionPrefix(prefix);
  if (!p) return seed;
  const rename = (name: string) => prefixedCollection(name, p);
  // Logical keys before rename — used to rewrite M2A junction `collection` values
  // (schema one_allowed_collections are prefixed; seed must match).
  const logicalNames = new Set(Object.keys(seed.items ?? {}));
  const items: Record<string, Record<string, unknown>[]> = {};
  for (const [collection, rows] of Object.entries(seed.items ?? {})) {
    items[rename(collection)] = rows.map((row) =>
      remapSeedCollectionField(row, rename, logicalNames),
    );
  }
  return {
    // files are Directus system assets — never prefix; keep as-is
    files: seed.files,
    items,
  };
}

/**
 * Prefix M2A junction `collection` string values (e.g. block_hero → dkit_block_hero).
 * Nested translation/O2M objects are walked; other fields are left alone.
 */
function remapSeedCollectionField(
  row: Record<string, unknown>,
  rename: (name: string) => string,
  logicalNames: Set<string>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (
      key === "collection" &&
      typeof value === "string" &&
      logicalNames.has(value)
    ) {
      out[key] = rename(value);
    } else if (Array.isArray(value)) {
      out[key] = value.map((entry) =>
        entry && typeof entry === "object" && !Array.isArray(entry)
          ? remapSeedCollectionField(
              entry as Record<string, unknown>,
              rename,
              logicalNames,
            )
          : entry,
      );
    } else if (value && typeof value === "object") {
      out[key] = remapSeedCollectionField(
        value as Record<string, unknown>,
        rename,
        logicalNames,
      );
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function buildCollectionMap(
  logicalNames: string[],
  prefix: string,
): Record<string, string> {
  const p = normalizeCollectionPrefix(prefix);
  const map: Record<string, string> = {};
  for (const name of logicalNames) {
    map[name] = prefixedCollection(name, p);
  }
  return map;
}

/**
 * Remap nested `languages_code` in a seed bundle to the project default locale.
 * Registry multilocales seeds author `en-US` as a placeholder; at apply time we
 * point every translation row at `defaultLocale` (one row per item — no clone).
 * If an item has multiple translation rows, keep a single row (prefer one that
 * already targeted `defaultLocale`, otherwise the first).
 */
export function remapSeedTranslationLocales(
  seed: SeedBundle,
  defaultLocale: string,
): SeedBundle {
  const locale = defaultLocale.trim() || "en-US";
  const items: Record<string, Record<string, unknown>[]> = {};
  for (const [collection, rows] of Object.entries(seed.items ?? {})) {
    items[collection] = rows.map((row) =>
      remapLanguagesCodeDeep(row, locale),
    );
  }
  return {
    files: seed.files,
    items,
  };
}

function remapLanguagesCodeDeep(
  value: unknown,
  locale: string,
): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const row = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(row)) {
    if (key === "languages_code" && typeof v === "string") {
      out[key] = locale;
    } else if (Array.isArray(v)) {
      const mapped = v.map((entry) =>
        entry && typeof entry === "object" && !Array.isArray(entry)
          ? remapLanguagesCodeDeep(entry, locale)
          : entry,
      );
      if (
        key === "translations" &&
        mapped.length > 1 &&
        mapped.every(
          (entry) =>
            entry &&
            typeof entry === "object" &&
            !Array.isArray(entry) &&
            "languages_code" in entry,
        )
      ) {
        const original = v as Record<string, unknown>[];
        const preferredIdx = original.findIndex(
          (entry) =>
            entry &&
            typeof entry === "object" &&
            entry.languages_code === locale,
        );
        const idx = preferredIdx >= 0 ? preferredIdx : 0;
        out[key] = [mapped[idx]!];
      } else {
        out[key] = mapped;
      }
    } else if (v && typeof v === "object") {
      out[key] = remapLanguagesCodeDeep(v, locale);
    } else {
      out[key] = v;
    }
  }
  return out;
}
