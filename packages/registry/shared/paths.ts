/**
 * Module URL helpers.
 * Installed as `lib/dkit/paths.ts`. Safe to edit.
 *
 * Prefer `moduleHref` in UI blocks instead of prop-drilling `basePath` from routes.
 */
import {
  joinModulePath,
  moduleBasePath,
  multilocale,
} from "@/lib/dkit/config";

/** Sync join of module basePath + segments (no locale prefix). */
export function modulePath(moduleId: string, ...parts: string[]): string {
  return joinModulePath(moduleBasePath(moduleId), ...parts);
}

/**
 * Prefix a path with the active request locale when multilocales is on.
 * `/blog/post` → `/en-US/blog/post`
 */
export async function withLocalePrefix(pathname: string): Promise<string> {
  const path =
    !pathname || pathname === "/"
      ? "/"
      : pathname.startsWith("/")
        ? pathname
        : `/${pathname}`;
  if (!multilocale) return path;
  try {
    const { getRequestLocale } = await import("@/lib/dkit/locale");
    const locale = await getRequestLocale();
    if (!locale) return path;
    if (path === "/") return `/${locale}`;
    return `/${locale}${path}`;
  } catch {
    return path;
  }
}

/**
 * Locale-aware href for a module route.
 * `moduleHref("blog", slug)` → `/blog/slug` or `/en-US/blog/slug` when multilocales.
 */
export async function moduleHref(
  moduleId: string,
  ...parts: string[]
): Promise<string> {
  return withLocalePrefix(modulePath(moduleId, ...parts));
}
