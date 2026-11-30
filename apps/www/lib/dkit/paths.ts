/**
 * Module URL helpers for www docs / registry block previews.
 * Mirrors packages/registry/shared/paths.ts (installed as lib/dkit/paths.ts).
 */
import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";

export function modulePath(moduleId: string, ...parts: string[]): string {
  return joinModulePath(moduleBasePath(moduleId), ...parts);
}

export async function withLocalePrefix(pathname: string): Promise<string> {
  if (!pathname || pathname === "/") return "/";
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

export async function moduleHref(
  moduleId: string,
  ...parts: string[]
): Promise<string> {
  return withLocalePrefix(modulePath(moduleId, ...parts));
}
