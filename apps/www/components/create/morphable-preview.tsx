"use client";

import { PreviewThemeStyle } from "@/components/create/preview-theme-style";
import { RecipeDemoBrowser } from "@/components/recipe-demo-browser";
import type { CreateThemeState } from "@/lib/create/themes";
import { useShadcnThemeVars } from "@/lib/create/use-theme-vars";
import { PreviewStyleProvider } from "@/preview/style-context";
import {
  useId,
  useMemo,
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

function themeFingerprint(theme: CreateThemeState): string {
  return [
    theme.style,
    theme.baseColor,
    theme.theme,
    theme.chartColor,
    theme.font,
    theme.fontHeading,
    theme.radius,
    theme.menuColor,
    theme.menuAccent,
  ].join(":");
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
  children: ReactNode;
  liveDemoUrl?: string;
  liveDemoHost?: string;
}) {
  const style = theme.style || "nova";
  const vars = useShadcnThemeVars(theme);
  const displayUrl = dummyPreviewUrl(recipeId, style);
  const reactId = useId().replace(/:/g, "");
  const scopeId = `p${reactId}`;
  const fp = useMemo(() => themeFingerprint(theme), [theme]);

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
        <PreviewThemeStyle scopeId={scopeId} vars={vars} />
        <PreviewStyleProvider style={style}>
          <div
            key={`${recipeId}:${fp}`}
            data-dkit-preview-scope={scopeId}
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
