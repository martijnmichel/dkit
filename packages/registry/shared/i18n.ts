/**
 * Shared Directus content-locale helpers.
 * Installed as `lib/dkit/i18n.ts` when project `multilocale` is on.
 * Safe to edit.
 */
import { defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";

export type TranslationCode = string | { code?: string };

export type TranslationLike = {
  languages_code?: TranslationCode | null;
};

export type WithTranslations<T extends TranslationLike> = {
  translations?: T[] | null;
};

export function translationCode(
  languages_code: TranslationCode | null | undefined,
): string | undefined {
  if (typeof languages_code === "string") return languages_code;
  return languages_code?.code;
}

/** Exact locale only — never fall back to another language's row. */
export function pickTranslation<T extends TranslationLike>(
  rows: T[] | null | undefined,
  locale: string,
): T | undefined {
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

type NonEmpty = { _nempty: true };

/**
 * Filter: item must have a translation for `locale` with every listed field
 * non-empty. Defaults to title + slug (posts, pages, projects, services).
 *
 * Uses a flat relational filter (implicit AND). Nested `_and` under
 * `translations` is not part of `@directus/sdk` `NestedRelationalFilter`.
 */
export function requireLocaleTranslation(locale: string): {
  translations: {
    languages_code: { _eq: string };
    title: NonEmpty;
    slug: NonEmpty;
  };
};
export function requireLocaleTranslation(
  locale: string,
  fields: readonly ["question", "answer"],
): {
  translations: {
    languages_code: { _eq: string };
    question: NonEmpty;
    answer: NonEmpty;
  };
};
export function requireLocaleTranslation(
  locale: string,
  fields: readonly ["quote"],
): {
  translations: {
    languages_code: { _eq: string };
    quote: NonEmpty;
  };
};
export function requireLocaleTranslation(
  locale: string,
  fields: readonly ["label"],
): {
  translations: {
    languages_code: { _eq: string };
    label: NonEmpty;
  };
};
export function requireLocaleTranslation(
  locale: string,
  fields: readonly string[] = ["title", "slug"],
): { translations: Record<string, { _eq: string } | NonEmpty> } {
  const translations: Record<string, { _eq: string } | NonEmpty> = {
    languages_code: { _eq: locale },
  };
  for (const field of fields) {
    translations[field] = { _nempty: true };
  }
  return { translations };
}

/**
 * Filter: translation for `locale` whose slug equals `slug` and title is set.
 * Flat relational shape — assignable to `QueryFilter` without casts.
 */
export function requireLocaleTranslationBySlug(locale: string, slug: string): {
  translations: {
    languages_code: { _eq: string };
    slug: { _eq: string };
    title: NonEmpty;
  };
} {
  return {
    translations: {
      languages_code: { _eq: locale },
      slug: { _eq: slug },
      title: { _nempty: true },
    },
  };
}

/**
 * Deep query: only load translation rows for this locale.
 * Use as `deep: translationsDeepFilter(locale)` on readItems.
 */
export function translationsDeepFilter(locale: string): {
  translations: { _filter: { languages_code: { _eq: string } } };
} {
  return {
    translations: { _filter: { languages_code: { _eq: locale } } },
  };
}

/**
 * True when every listed field is a non-empty string on the translation row.
 * Defaults to title + slug.
 */
export function isUsableTranslation<T extends object>(
  trans: T | null | undefined,
  fields: readonly string[] = ["title", "slug"],
): trans is T {
  if (!trans) return false;
  const row = trans as Record<string, unknown>;
  return fields.every((f) => Boolean(String(row[f] ?? "").trim()));
}

type WithLocaleRequiredOptions = {
  required: readonly string[];
  fallbackLocale?: string;
};

type WithLocaleOptionalOptions = {
  required?: undefined;
  fallbackLocale?: string;
};

type TranslationOf<TRow> = TRow extends {
  translations?: Array<infer T> | null;
}
  ? Extract<T, TranslationLike>
  : TranslationLike;

/**
 * Pick a translation for `locale` (optional fallback) and map to a public shape.
 * When `required` is set, missing/empty fields → `null` and `map` receives a defined translation.
 */
export function withLocale<TRow extends WithTranslations<TranslationLike>, TOut>(
  row: TRow,
  locale: string,
  map: (row: TRow, trans: TranslationOf<TRow>) => TOut | null,
  options: WithLocaleRequiredOptions,
): TOut | null;
export function withLocale<TRow extends WithTranslations<TranslationLike>, TOut>(
  row: TRow,
  locale: string,
  map: (row: TRow, trans: TranslationOf<TRow> | undefined) => TOut | null,
  options?: WithLocaleOptionalOptions,
): TOut | null;
/** @internal overload impl — keep loose so required/optional map signatures both type-check */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function withLocale(
  row: any,
  locale: string,
  map: any,
  options?: { required?: readonly string[]; fallbackLocale?: string },
): any {
  let trans = pickTranslation(row.translations, locale);
  if (!trans && options?.fallbackLocale) {
    trans = pickTranslation(row.translations, options.fallbackLocale);
  }
  if (options?.required) {
    if (!isUsableTranslation(trans, options.required)) return null;
    return map(row, trans);
  }
  return map(row, trans);
}
