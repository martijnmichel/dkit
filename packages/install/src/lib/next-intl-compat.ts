import { isNextAtLeast } from "./dep-version.js";

/** next/root-params is stable on Next.js ≥ 16.3 — preferred over setRequestLocale. */
export function usesNextRootParams(projectRoot: string): boolean {
  return isNextAtLeast(projectRoot, 16, 3);
}

/** Emit setRequestLocale only for next-intl on Next < 16.3. */
export function shouldEmitSetRequestLocale(
  projectRoot: string,
  localeAdapter?: string,
): boolean {
  return (
    localeAdapter === "next-intl" && !usesNextRootParams(projectRoot)
  );
}
