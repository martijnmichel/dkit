"use client";

import { PreviewThemeStyle } from "@/components/create/preview-theme-style";
import { RecipeDemoBrowser } from "@/components/recipe-demo-browser";
import type { CreateThemeState } from "@/lib/create/themes";
import { useShadcnThemeVars } from "@/lib/create/use-theme-vars";
import { PreviewStyleProvider } from "@/preview/style-context";
import { cn } from "@/lib/utils";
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
  /** Shared vars from parent — keeps chrome swatches + preview in lockstep. */
  vars: varsProp,
  children,
  liveDemoUrl,
  liveDemoHost,
  /** Fill parent height (create studio). */
  fill = false,
}: {
  recipeId: string;
  title: string;
  theme: CreateThemeState;
  vars?: Record<string, string>;
  children: ReactNode;
  liveDemoUrl?: string;
  liveDemoHost?: string;
  fill?: boolean;
}) {
  const style = theme.style || "nova";
  const localVars = useShadcnThemeVars(varsProp ? null : theme);
  const vars = varsProp ?? localVars;
  const displayUrl = dummyPreviewUrl(recipeId, style);
  const reactId = useId().replace(/:/g, "");
  const scopeId = `p${reactId}`;
  const fp = useMemo(() => themeFingerprint(theme), [theme]);

  return (
    <div className={cn("flex flex-col gap-3", fill && "h-full min-h-0")}>
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-sm",
          !fill && "h-[70vh]",
        )}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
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
            className="min-h-0 flex-1 overflow-auto"
            onClickCapture={guardPreviewLinks}
          >
            {children}
          </div>
        </PreviewStyleProvider>
      </div>
      {liveDemoUrl && !fill ? (
        <details className="shrink-0 rounded-xl border border-border bg-background/60 px-3 py-2 text-sm">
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
