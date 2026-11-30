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
