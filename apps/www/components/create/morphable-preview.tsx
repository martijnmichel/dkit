"use client";

import { RecipeDemoBrowser } from "@/components/recipe-demo-browser";
import {
  buildPreviewVars,
  type CreateThemeState,
} from "@/lib/create/themes";
import { PreviewStyleProvider } from "@/preview/style-context";
import {
  useEffect,
  useMemo,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";

function dummyPreviewUrl(recipeId: string, style: string): string {
  return `https://${recipeId}.preview.dkit.run/?style=${encodeURIComponent(style)}`;
}

/** Keep in-preview links from navigating the marketing site away. */
function guardPreviewLinks(e: MouseEvent) {
  const el = e.target as HTMLElement | null;
  const a = el?.closest?.("a");
  if (!a) return;
  const href = a.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("mailto:")) return;
  if (href.startsWith("http") && !href.includes(".preview.dkit.run")) return;
  e.preventDefault();
  e.stopPropagation();
}

export function MorphableRecipePreview({
  recipeId,
  title,
  theme,
  children,
  liveDemoUrl,
  liveDemoHost,
}: {
  recipeId: string;
  title: string;
  theme: CreateThemeState;
  /** Server-rendered recipe tree from RecipePreviewMount */
  children: ReactNode;
  liveDemoUrl?: string;
  liveDemoHost?: string;
}) {
  const style = theme.style || "nova";
  const vars = useMemo(() => buildPreviewVars(theme), [theme]);
  const displayUrl = dummyPreviewUrl(recipeId, style);
  const scopeRef = useRef<HTMLDivElement>(null);

  // Recipe CSS sets tokens on [data-dkit-recipe-root] — apply morph overrides there
  // so they win over the stylesheet (parent inline style cannot).
  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;

    function apply() {
      const root = scope.querySelector(
        "[data-dkit-recipe-root]",
      ) as HTMLElement | null;
      if (!root) return null;
      for (const [k, v] of Object.entries(vars)) {
        if (!k.startsWith("--") || !v) continue;
        root.style.setProperty(k, v);
      }
      return root;
    }

    let root = apply();
    const mo = new MutationObserver(() => {
      root = apply();
    });
    mo.observe(scope, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      if (!root) return;
      for (const k of Object.keys(vars)) {
        if (k.startsWith("--")) root.style.removeProperty(k);
      }
    };
  }, [vars]);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-border bg-background shadow-sm">
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <div className="min-w-0 flex-1 truncate rounded-md border border-border/80 bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
            {displayUrl}
          </div>
        </div>
        <PreviewStyleProvider style={style}>
          <div
            ref={scopeRef}
            key={`${recipeId}:${style}`}
            data-dkit-preview-scope
            className="h-[70vh] overflow-auto"
            onClickCapture={guardPreviewLinks}
          >
            {children}
          </div>
        </PreviewStyleProvider>
      </div>
      {liveDemoUrl ? (
        <details className="rounded-xl border border-border bg-background/60 px-3 py-2 text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            Live demo (baked style — not morphable)
          </summary>
          <RecipeDemoBrowser
            title={title}
            url={liveDemoUrl}
            host={liveDemoHost || new URL(liveDemoUrl).host}
          />
        </details>
      ) : null}
    </div>
  );
}
