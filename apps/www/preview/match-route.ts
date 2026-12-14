export type PreviewRoutePattern = {
  /** e.g. `/blog/:slug` */
  pattern: string;
  /** Import path under `@/preview/recipes/<id>/` without extension, e.g. `blog/[slug]/page` */
  importPath: string;
};

/** Turn `blog/[slug]/page.tsx` rel → `{ pattern: "/blog/:slug", importPath: "blog/[slug]/page" }`. */
export function pageFileToRoute(relPosix: string): PreviewRoutePattern | null {
  const normalized = relPosix.replace(/\\/g, "/").replace(/^\//, "");
  if (!normalized.endsWith("/page.tsx") && !normalized.endsWith("/page.jsx")) {
    if (normalized === "page.tsx" || normalized === "page.jsx") {
      return { pattern: "/", importPath: "page" };
    }
    return null;
  }
  const withoutPage = normalized.replace(/\/page\.tsx$|\/page\.jsx$/, "");
  const parts = withoutPage.split("/").filter(Boolean);
  const pattern =
    "/" +
    parts
      .map((p) => (p.startsWith("[") && p.endsWith("]") ? `:${p.slice(1, -1)}` : p))
      .join("/");
  return {
    pattern: pattern === "/" ? "/" : pattern.replace(/\/$/, "") || "/",
    importPath: `${withoutPage}/page`.replace(/^\//, ""),
  };
}

export function matchPreviewPath(
  pathname: string,
  routes: PreviewRoutePattern[],
): { importPath: string; params: Record<string, string> } | null {
  const path = normalizePreviewPath(pathname);
  const exact = routes.find((r) => r.pattern === path);
  if (exact) return { importPath: exact.importPath, params: {} };

  for (const route of routes) {
    if (!route.pattern.includes(":")) continue;
    const keys = route.pattern.split("/").filter(Boolean);
    const vals = path.split("/").filter(Boolean);
    if (keys.length !== vals.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i]!;
      const v = vals[i]!;
      if (k.startsWith(":")) params[k.slice(1)] = decodeURIComponent(v);
      else if (k !== v) {
        ok = false;
        break;
      }
    }
    if (ok) return { importPath: route.importPath, params };
  }
  return null;
}

export function normalizePreviewPath(input: string): string {
  let p = (input || "/").trim() || "/";
  try {
    if (p.startsWith("http://") || p.startsWith("https://")) {
      p = new URL(p).pathname;
    }
  } catch {
    /* keep */
  }
  const q = p.indexOf("?");
  if (q >= 0) p = p.slice(0, q);
  const h = p.indexOf("#");
  if (h >= 0) p = p.slice(0, h);
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p || "/";
}
