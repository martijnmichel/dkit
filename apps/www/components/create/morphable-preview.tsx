"use client";

import {
  DeployTerminal,
  type DeployTerminalLine,
} from "@/components/create/deploy-terminal";
import { PreviewThemeStyle } from "@/components/create/preview-theme-style";
import { RecipeDemoBrowser } from "@/components/recipe-demo-browser";
import type { CreateThemeState } from "@/lib/create/themes";
import { useShadcnThemeVars } from "@/lib/create/use-theme-vars";
import { PreviewStyleProvider } from "@/preview/style-context";
import { cn } from "@/lib/utils";
import {
  useId,
  useMemo,
  type CSSProperties,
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

/**
 * Only style packs need a remount (different generated UI).
 * Colors / fonts / radius stream via CSS vars — remounting on those
 * re-trips Suspense and races the theme-vars fetch.
 */
function stylePackKey(theme: CreateThemeState): string {
  return theme.style || "nova";
}

export type PreviewPaneTab = "browser" | "terminal";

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
  tab = "browser",
  onTabChange,
  terminalCommand,
  terminalLines,
  terminalStatus,
  terminalError,
}: {
  recipeId: string;
  title: string;
  theme: CreateThemeState;
  vars?: Record<string, string>;
  children: ReactNode;
  liveDemoUrl?: string;
  liveDemoHost?: string;
  fill?: boolean;
  tab?: PreviewPaneTab;
  onTabChange?: (tab: PreviewPaneTab) => void;
  /** Shell command shown in the Terminal tab before/while deploying. */
  terminalCommand?: string;
  terminalLines?: DeployTerminalLine[];
  terminalStatus?: string | null;
  terminalError?: string | null;
}) {
  const style = theme.style || "nova";
  const localVars = useShadcnThemeVars(varsProp ? null : theme);
  const vars = varsProp ?? localVars;
  const displayUrl = dummyPreviewUrl(recipeId, style);
  const reactId = useId().replace(/:/g, "");
  const scopeId = `p${reactId}`;
  const packKey = useMemo(() => stylePackKey(theme), [theme.style]);
  const primary = vars["--primary"] || vars["--color-primary"];
  const muted = vars["--muted"] || vars["--color-muted"];
  const chart = vars["--chart-1"] || vars["--color-chart-1"];
  const showTabs = Boolean(onTabChange);

  return (
    <div className={cn("flex flex-col gap-3", fill && "h-full min-h-0")}>
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-sm",
          !fill && "h-[70vh]",
        )}
      >
        {showTabs ? (
          <div className="flex shrink-0 items-center gap-1 border-b border-border bg-muted/30 px-2 pt-2">
            {(
              [
                { id: "browser" as const, label: "Browser" },
                { id: "terminal" as const, label: "Terminal" },
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTabChange?.(t.id)}
                  className={cn(
                    "rounded-t-md px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border border-b-0 border-border bg-background text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  aria-pressed={active}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <div className="min-w-0 flex-1 truncate rounded-md border border-border/80 bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
            {tab === "terminal" ? "dkit deploy — railway" : displayUrl}
          </div>
          <div
            className="flex shrink-0 items-center gap-1"
            title="Theme tokens (primary · muted · chart)"
            aria-label="Theme color swatches"
          >
            <span
              className="size-3.5 rounded-sm ring-1 ring-border"
              style={primary ? { background: primary } : undefined}
            />
            <span
              className="size-3.5 rounded-sm ring-1 ring-border"
              style={muted ? { background: muted } : undefined}
            />
            <span
              className="size-3.5 rounded-sm ring-1 ring-border"
              style={chart ? { background: chart } : undefined}
            />
          </div>
        </div>
        <PreviewThemeStyle scopeId={scopeId} vars={vars} />
        <PreviewStyleProvider style={style}>
          <div
            key={`${recipeId}:${packKey}`}
            data-dkit-preview-scope={scopeId}
            className="min-h-0 flex-1 overflow-hidden"
            style={vars as CSSProperties}
            onClickCapture={tab === "browser" ? guardPreviewLinks : undefined}
          >
            {tab === "terminal" ? (
              <DeployTerminal
                command={
                  terminalCommand?.trim() ||
                  "npx @kurbo/dkit create blog my-site"
                }
                lines={terminalLines ?? []}
                status={terminalStatus}
                error={terminalError}
                className="h-full"
              />
            ) : (
              <div className="h-full min-h-0 overflow-auto">{children}</div>
            )}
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
