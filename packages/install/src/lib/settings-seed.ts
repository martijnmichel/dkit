/**
 * @deprecated Prefer `normalizeTranslationSeedItems` + snapshot fields.
 * Kept as a thin wrapper for settings-only call sites / tests.
 */
import { normalizeTranslationSeedItems } from "./translation-seed.js";

export type SettingsSeedItems = {
  site_settings?: Record<string, unknown>[];
  [collection: string]: Record<string, unknown>[] | undefined;
};

const SETTINGS_FIELDS = ["site_name", "tagline"];

/** Adapt recipe / module settings seed items for the project's locale mode. */
export function normalizeSettingsSeedItems(
  items: SettingsSeedItems,
  opts: { multilocale: boolean; defaultLocale: string },
): SettingsSeedItems {
  return normalizeTranslationSeedItems(items, {
    fieldsByCollection: { site_settings: SETTINGS_FIELDS },
    multilocale: opts.multilocale,
    defaultLocale: opts.defaultLocale,
  });
}
