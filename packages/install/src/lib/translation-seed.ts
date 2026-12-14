/**
 * Recipe seeds are authored flat; multilocales schemas store copy on
 * `translations[]`. Derive translated fields from the module snapshot and
 * wrap flat rows (same idea as nav-seed / settings-seed).
 */

const SKIP_TRANSLATION_FIELDS = new Set([
  "id",
  "languages_code",
]);

type SnapshotRelation = {
  collection?: string;
  field?: string;
  related_collection?: string | null;
  meta?: {
    one_collection?: string | null;
    one_field?: string | null;
    many_collection?: string | null;
    many_field?: string | null;
  } | null;
};

type SnapshotCollection = {
  collection?: string;
  fields?: Array<{ field?: string }>;
};

/** parent collection → fields that live on `*_translations` (dkit.rest snapshots). */
export function translatedFieldsFromSnapshot(
  snapshot: unknown,
): Record<string, string[]> {
  if (!snapshot || typeof snapshot !== "object") return {};
  const relations = (snapshot as { relations?: SnapshotRelation[] }).relations;
  const collections = (snapshot as { collections?: SnapshotCollection[] })
    .collections;
  if (!Array.isArray(relations) || !Array.isArray(collections)) return {};

  const parentToTranslations = new Map<string, string>();
  for (const rel of relations) {
    const meta = rel.meta;
    if (!meta) continue;
    if (meta.one_field !== "translations") continue;
    if (typeof meta.one_collection !== "string") continue;
    if (typeof meta.many_collection !== "string") continue;
    parentToTranslations.set(meta.one_collection, meta.many_collection);
  }

  const fieldsByCollection = new Map<string, string[]>();
  for (const col of collections) {
    if (typeof col.collection !== "string" || !Array.isArray(col.fields)) {
      continue;
    }
    fieldsByCollection.set(
      col.collection,
      col.fields
        .map((f) => f.field)
        .filter((f): f is string => Boolean(f)),
    );
  }

  const out: Record<string, string[]> = {};
  for (const [parent, translationsCollection] of parentToTranslations) {
    const translated = (fieldsByCollection.get(translationsCollection) ?? [])
      .filter(
        (f) =>
          !SKIP_TRANSLATION_FIELDS.has(f) &&
          !f.endsWith("_id") &&
          f !== "languages_id",
      );
    if (translated.length) out[parent] = [...new Set(translated)];
  }
  return out;
}

function hasTranslations(row: Record<string, unknown>): boolean {
  return Array.isArray(row.translations) && row.translations.length > 0;
}

function wrapRow(
  row: Record<string, unknown>,
  translatedFields: string[],
  locale: string,
): Record<string, unknown> {
  const fieldSet = new Set(translatedFields);

  if (hasTranslations(row)) {
    const rest: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (fieldSet.has(k)) continue;
      rest[k] = v;
    }
    return rest;
  }

  const translation: Record<string, unknown> = { languages_code: locale };
  const rest: Record<string, unknown> = {};
  let moved = 0;
  for (const [k, v] of Object.entries(row)) {
    if (fieldSet.has(k)) {
      if (v !== undefined) {
        translation[k] = v;
        moved += 1;
      }
      continue;
    }
    rest[k] = v;
  }
  if (!moved) return rest;
  return { ...rest, translations: [translation] };
}

function flattenRow(
  row: Record<string, unknown>,
  translatedFields: string[],
): Record<string, unknown> {
  if (!hasTranslations(row)) return row;
  const translations = row.translations as Record<string, unknown>[];
  const t = translations[0] ?? {};
  const { translations: _drop, ...rest } = row;
  const out: Record<string, unknown> = { ...rest };
  for (const field of translatedFields) {
    if (typeof t[field] === "string" || t[field] != null) {
      out[field] = t[field];
    }
  }
  return out;
}

export function normalizeTranslationSeedItems(
  items: Record<string, Record<string, unknown>[] | undefined>,
  opts: {
    fieldsByCollection: Record<string, string[]>;
    multilocale: boolean;
    defaultLocale: string;
  },
): Record<string, Record<string, unknown>[]> {
  const locale = opts.defaultLocale.trim() || "en-US";
  const out: Record<string, Record<string, unknown>[]> = {};

  for (const [collection, rows] of Object.entries(items)) {
    if (!Array.isArray(rows)) continue;
    const fields = opts.fieldsByCollection[collection];
    if (!fields?.length) {
      out[collection] = rows;
      continue;
    }
    out[collection] = rows.map((row) =>
      opts.multilocale
        ? wrapRow(row, fields, locale)
        : flattenRow(row, fields),
    );
  }
  return out;
}
