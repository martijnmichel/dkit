/**
 * Shared Directus content-locale helpers.
 * Installed as `lib/dkit/i18n.ts` when project `multilocale` is on.
 * Safe to edit.
 */
import { defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";

export function translationCode(
  languages_code: string | { code?: string } | null | undefined,
): string | undefined {
  if (typeof languages_code === "string") return languages_code;
  return languages_code?.code;
}

/** Exact locale only — never fall back to another language's row. */
export function pickTranslation<
  T extends { languages_code?: string | { code?: string } },
>(rows: T[] | null | undefined, locale: string): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return rows.find((r) => translationCode(r.languages_code) === locale);
}

/** Resolve explicit locale → request adapter → project defaultLocale. */
export async function resolveLocale(
  explicit?: string | null,
): Promise<string> {
  if (explicit) return explicit;
  try {
    const req = await getRequestLocale();
    if (req) return req;
  } catch {
    /* locale helper unavailable */
  }
  return defaultLocale;
}

/**
 * Filter: item must have a translation for `locale` with every listed field
 * non-empty. Defaults to title + slug (posts, pages, projects, services).
 */
export function requireLocaleTranslation(
  locale: string,
  fields: string[] = ["title", "slug"],
) {
  return {
    translations: {
      _and: [
        { languages_code: { _eq: locale } },
        ...fields.map((field) => ({ [field]: { _nempty: true } })),
      ],
    },
  };
}

/** Deep query: only load translation rows for this locale. */
export function translationsDeepFilter(locale: string) {
  return {
    translations: { _filter: { languages_code: { _eq: locale } } },
  } as Record<string, unknown>;
}

/**
 * True when every listed field is a non-empty string on the translation row.
 * Defaults to title + slug.
 */
export function isUsableTranslation(
  trans: object | null | undefined,
  fields: string[] = ["title", "slug"],
): boolean {
  if (!trans) return false;
  const row = trans as Record<string, unknown>;
  return fields.every((f) => Boolean(String(row[f] ?? "").trim()));
}
