import fs from "node:fs";
import path from "node:path";

export type SemVer = { major: number; minor: number; patch: number };

/** Coerce a package.json version / range string to major.minor.patch. */
export function coerceSemVer(raw: string | undefined | null): SemVer | null {
  if (!raw || typeof raw !== "string") return null;
  const match = raw.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3] ?? 0),
  };
}

/** Read a dependency version range from the project package.json. */
export function readDepVersion(
  projectRoot: string,
  name: string,
): string | null {
  const pkgPath = path.join(projectRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return (
      pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? null
    );
  } catch {
    return null;
  }
}

export function isAtLeast(
  version: SemVer | null,
  major: number,
  minor: number,
  patch = 0,
): boolean {
  if (!version) return false;
  if (version.major !== major) return version.major > major;
  if (version.minor !== minor) return version.minor > minor;
  return version.patch >= patch;
}

/** True when project's `next` dependency is ≥ major.minor (e.g. 16.3). */
export function isNextAtLeast(
  projectRoot: string,
  major: number,
  minor: number,
  patch = 0,
): boolean {
  return isAtLeast(
    coerceSemVer(readDepVersion(projectRoot, "next")),
    major,
    minor,
    patch,
  );
}
