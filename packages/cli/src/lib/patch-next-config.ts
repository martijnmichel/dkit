import fs from "node:fs";
import path from "node:path";

/**
 * create-next-app (Next 16+) enables cacheComponents / partialPrefetching.
 * Directus-backed dkit apps fetch in layouts/metadata — turn those off so
 * recipes work out of the box.
 */
export function patchNextConfigForDirectus(projectRoot: string): boolean {
  const candidates = ["next.config.ts", "next.config.mjs", "next.config.js"];
  const file = candidates
    .map((name) => path.join(projectRoot, name))
    .find((p) => fs.existsSync(p));
  if (!file) return false;

  let src = fs.readFileSync(file, "utf8");
  const before = src;

  // Explicit false when the flag is present (including true).
  src = src.replace(
    /cacheComponents\s*:\s*true\b/g,
    "cacheComponents: false",
  );
  src = src.replace(
    /partialPrefetching\s*:\s*true\b/g,
    "partialPrefetching: false",
  );

  // If neither flag exists, inject into the nextConfig object literal.
  if (
    !/\bcacheComponents\s*:/.test(src) &&
    /const\s+nextConfig\s*[:=]\s*(?:NextConfig\s*)?\{/.test(src)
  ) {
    src = src.replace(
      /(const\s+nextConfig\s*[:=]\s*(?:NextConfig\s*)?\{)/,
      "$1\n  cacheComponents: false,",
    );
  }

  if (src === before) return false;
  fs.writeFileSync(file, src, "utf8");
  return true;
}
