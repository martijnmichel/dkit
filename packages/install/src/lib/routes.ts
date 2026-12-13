import fs from "node:fs";
import path from "node:path";
import {
  normalizeLocaleFolder,
  type DkitProjectConfig,
  type Framework,
} from "@dkit/shared";

/** Turn `/blog` into filesystem segments under app/ or pages/ */
export function basePathToFsSegments(basePath: string): string[] {
  return basePath
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
}

const PREFERRED_LOCALE_SEGMENTS = ["[locale]", "[lang]", "[localeCode]"];

/**
 * Detect a Next.js App Router locale dynamic segment (e.g. `app/[locale]`).
 * Prefers common names; falls back to any `[param]` folder that has a layout.
 */
export function detectAppLocaleSegment(appRoot: string): string | null {
  if (!fs.existsSync(appRoot)) return null;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(appRoot, { withFileTypes: true });
  } catch {
    return null;
  }
  const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);
  for (const name of PREFERRED_LOCALE_SEGMENTS) {
    if (dirs.includes(name)) return name;
  }
  for (const name of dirs) {
    if (!/^\[[^\]]+\]$/.test(name)) continue;
    if (fs.existsSync(path.join(appRoot, name, "layout.tsx"))) return name;
    if (fs.existsSync(path.join(appRoot, name, "layout.jsx"))) return name;
  }
  return null;
}

/** Resolve Next app/ (or src/app) directory if present. */
export function resolveNextAppRoot(projectRoot: string): string | null {
  for (const rel of ["app", "src/app"]) {
    const abs = path.join(projectRoot, rel);
    if (fs.existsSync(abs)) return abs;
  }
  return null;
}

/**
 * Locale App Router segment for scaffolding.
 * Order: `dkit.json` `localeFolder` → detect existing folder → multilocales default.
 */
export function resolveLocaleFolder(
  config: Pick<DkitProjectConfig, "localeFolder" | "multilocale">,
  appRoot: string | null,
): string | null {
  if (config.localeFolder === "") return null;
  const fromConfig = normalizeLocaleFolder(config.localeFolder);
  if (fromConfig) return fromConfig;
  if (appRoot) {
    const detected = detectAppLocaleSegment(appRoot);
    if (detected) return detected;
  }
  if (config.multilocale) return "[locale]";
  return null;
}

/**
 * Filesystem segments for a module basePath, optionally under `[locale]`.
 * URL path stays `/blog`; FS path becomes `app/[locale]/blog` when configured.
 */
export function appRouteFsSegments(
  projectRoot: string,
  framework: Framework,
  basePath: string,
  config?: Pick<DkitProjectConfig, "localeFolder" | "multilocale">,
): string[] {
  const segments = basePathToFsSegments(basePath);
  if (framework !== "next") return segments;
  const appRoot = resolveNextAppRoot(projectRoot);
  const localeSeg = resolveLocaleFolder(
    config ?? { multilocale: false },
    appRoot,
  );
  if (!localeSeg) return segments;
  // Don't double-prefix if basePath already starts with the locale segment
  if (segments[0] === localeSeg) return segments;
  return [localeSeg, ...segments];
}

export function routeConflictPaths(
  projectRoot: string,
  framework: Framework,
  basePath: string,
  config?: Pick<DkitProjectConfig, "localeFolder" | "multilocale">,
): string[] {
  const segments = basePathToFsSegments(basePath);
  if (segments.length === 0) return [];

  const candidates: string[] = [];
  if (framework === "next") {
    const withLocale = appRouteFsSegments(
      projectRoot,
      framework,
      basePath,
      config,
    );
    candidates.push(
      path.join(projectRoot, "app", ...withLocale),
      path.join(projectRoot, "src", "app", ...withLocale),
      path.join(projectRoot, "pages", ...segments),
      path.join(projectRoot, "src", "pages", ...segments),
    );
  } else {
    candidates.push(
      path.join(projectRoot, "pages", ...segments),
      path.join(projectRoot, "app", "pages", ...segments),
    );
  }

  return candidates.filter((p) => fs.existsSync(p));
}

export function normalizeBasePath(input: string): string {
  let v = input.trim() || "/";
  if (!v.startsWith("/")) v = `/${v}`;
  if (v.length > 1 && v.endsWith("/")) v = v.slice(0, -1);
  return v;
}

/** Suggest an alternate path when preferred is taken */
export function suggestAlternateBasePath(
  projectRoot: string,
  framework: Framework,
  preferred: string,
  config?: Pick<DkitProjectConfig, "localeFolder" | "multilocale">,
): string {
  const base = normalizeBasePath(preferred);
  if (routeConflictPaths(projectRoot, framework, base, config).length === 0) {
    return base;
  }
  const alts = [
    `${base}-dkit`,
    `/dkit${base === "/" ? "-content" : base}`,
    `${base}-content`,
  ];
  for (const alt of alts) {
    const n = normalizeBasePath(alt);
    if (routeConflictPaths(projectRoot, framework, n, config).length === 0) {
      return n;
    }
  }
  return normalizeBasePath(`${base}-${Date.now().toString(36).slice(-4)}`);
}
