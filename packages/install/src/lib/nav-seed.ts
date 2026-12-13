/**
 * Recipe nav overlays may be authored flat (name/label/href) or multilocales
 * (translations[]). Normalize to the shape the installed schema expects.
 */

export type NavSeedItems = {
  nav_menus?: Record<string, unknown>[];
  nav_items?: Record<string, unknown>[];
  [collection: string]: Record<string, unknown>[] | undefined;
};

function hasTranslations(row: Record<string, unknown>): boolean {
  return Array.isArray(row.translations) && row.translations.length > 0;
}

function toMultilocaleMenu(
  row: Record<string, unknown>,
  locale: string,
): Record<string, unknown> {
  if (hasTranslations(row)) return row;
  const { name, description, ...rest } = row;
  const translations: Record<string, unknown>[] = [];
  if (typeof name === "string" || typeof description === "string") {
    translations.push({
      languages_code: locale,
      ...(typeof name === "string" ? { name } : {}),
      ...(typeof description === "string" ? { description } : {}),
    });
  }
  return translations.length ? { ...rest, translations } : rest;
}

function toMultilocaleItem(
  row: Record<string, unknown>,
  locale: string,
): Record<string, unknown> {
  if (hasTranslations(row)) return row;
  const { label, href, ...rest } = row;
  const translations: Record<string, unknown>[] = [];
  if (typeof label === "string" || typeof href === "string") {
    translations.push({
      languages_code: locale,
      ...(typeof label === "string" ? { label } : {}),
      ...(typeof href === "string" ? { href } : {}),
    });
  }
  return translations.length ? { ...rest, translations } : rest;
}

function toFlatMenu(row: Record<string, unknown>): Record<string, unknown> {
  if (!hasTranslations(row)) return row;
  const translations = row.translations as Record<string, unknown>[];
  const t = translations[0] ?? {};
  const { translations: _drop, ...rest } = row;
  return {
    ...rest,
    ...(typeof t.name === "string" ? { name: t.name } : {}),
    ...(typeof t.description === "string"
      ? { description: t.description }
      : {}),
  };
}

function toFlatItem(row: Record<string, unknown>): Record<string, unknown> {
  if (!hasTranslations(row)) return row;
  const translations = row.translations as Record<string, unknown>[];
  const t = translations[0] ?? {};
  const { translations: _drop, ...rest } = row;
  return {
    ...rest,
    ...(typeof t.label === "string" ? { label: t.label } : {}),
    ...(typeof t.href === "string" ? { href: t.href } : {}),
  };
}

/** Adapt recipe nav seed items for the project's locale mode. */
export function normalizeNavSeedItems(
  items: NavSeedItems,
  opts: { multilocale: boolean; defaultLocale: string },
): NavSeedItems {
  const locale = opts.defaultLocale.trim() || "en-US";
  const out: NavSeedItems = { ...items };

  if (items.nav_menus) {
    out.nav_menus = items.nav_menus.map((row) =>
      opts.multilocale ? toMultilocaleMenu(row, locale) : toFlatMenu(row),
    );
  }
  if (items.nav_items) {
    out.nav_items = items.nav_items.map((row) =>
      opts.multilocale ? toMultilocaleItem(row, locale) : toFlatItem(row),
    );
  }
  return out;
}
