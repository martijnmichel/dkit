import fs from "node:fs";
import path from "node:path";
import type { LocaleAdapter } from "@dkit/shared";

/** Detect installed locale libraries from package.json dependencies. */
export function detectLocaleAdapters(projectRoot: string): LocaleAdapter[] {
  const pkgPath = path.join(projectRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return [];
  let pkg: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  } catch {
    return [];
  }
  const deps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
  };
  const found: LocaleAdapter[] = [];
  if (deps["next-intl"]) found.push("next-intl");
  if (deps.i18next || deps["next-i18next"] || deps["i18next-resources-to-backend"]) {
    found.push("i18next");
  }
  return found;
}

export type DetectedNextIntlLocales = {
  locales: string[];
  defaultLocale?: string;
};

/**
 * Read locales / defaultLocale from next-intl `i18n/routing.ts` when present.
 * Best-effort parse — used once at init to prefill dkit.json, not on every add.
 */
export function detectNextIntlLocales(
  projectRoot: string,
): DetectedNextIntlLocales | null {
  const candidates = [
    path.join(projectRoot, "i18n", "routing.ts"),
    path.join(projectRoot, "i18n", "routing.js"),
    path.join(projectRoot, "src", "i18n", "routing.ts"),
    path.join(projectRoot, "src", "i18n", "routing.js"),
  ];
  const file = candidates.find((p) => fs.existsSync(p));
  if (!file) return null;

  let raw: string;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }

  const localesMatch = raw.match(/locales\s*:\s*\[([^\]]*)\]/);
  if (!localesMatch?.[1]) return null;

  const locales = localesMatch[1]
    .split(",")
    .map((part) => {
      const m = part.match(/['"]([^'"]+)['"]/);
      return m?.[1]?.trim() ?? "";
    })
    .filter(Boolean);

  if (!locales.length) return null;

  const defaultMatch = raw.match(/defaultLocale\s*:\s*['"]([^'"]+)['"]/);
  const defaultLocale = defaultMatch?.[1]?.trim();

  return {
    locales,
    ...(defaultLocale ? { defaultLocale } : {}),
  };
}
