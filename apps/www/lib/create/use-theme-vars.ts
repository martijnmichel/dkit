"use client";

import { useEffect, useMemo, useState } from "react";
import type { CreateThemeState } from "@/lib/create/themes";
import {
  ensurePreviewFontLinks,
  resolvePreviewFont,
} from "@/lib/create/preview-fonts";
import { radiusScaleVars } from "@/lib/create/radius-scale";

function themeVarsQuery(theme: CreateThemeState): string {
  const q = new URLSearchParams({
    style: theme.style || "nova",
    baseColor: theme.baseColor || "neutral",
    theme: theme.theme || theme.baseColor || "neutral",
    chartColor: theme.chartColor || theme.theme || "neutral",
    radius: theme.radius || "default",
    font: theme.font || "inter",
    fontHeading: theme.fontHeading || "inherit",
    iconLibrary: theme.iconLibrary || "lucide",
    menuColor: theme.menuColor || "default",
    menuAccent: theme.menuAccent || "subtle",
  });
  return q.toString();
}

/** Optimistic font + radius vars (no network) so morph updates immediately. */
function localVarsFromTheme(theme: CreateThemeState): {
  vars: Record<string, string>;
  hrefs: string[];
} {
  const body = resolvePreviewFont(theme.font || "inter");
  const heading =
    !theme.fontHeading || theme.fontHeading === "inherit"
      ? body
      : resolvePreviewFont(theme.fontHeading);
  return {
    vars: {
      "--font-sans": body.family,
      "--font-heading": heading.family,
      "--font-display": heading.family,
      ...radiusScaleVars(theme.radius || "default"),
    },
    hrefs: [body.href, heading.href].filter(Boolean) as string[],
  };
}

/**
 * Live CSS vars from shadcn init (baseColor / theme / chartColor / fonts / …).
 * Pass `null` when a parent already owns the fetch (avoid duplicate requests).
 */
export function useShadcnThemeVars(
  theme: CreateThemeState | null,
): Record<string, string> {
  const key = theme ? themeVarsQuery(theme) : "";
  const local = useMemo(
    () =>
      theme
        ? localVarsFromTheme(theme)
        : { vars: {}, hrefs: [] as string[] },
    [theme?.font, theme?.fontHeading, theme?.radius],
  );
  const [remote, setRemote] = useState<Record<string, string>>({});

  useEffect(() => {
    ensurePreviewFontLinks(local.hrefs);
  }, [local.hrefs]);

  useEffect(() => {
    if (!theme || !key) return;
    let cancelled = false;
    const ctrl = new AbortController();
    (async () => {
      try {
        const res = await fetch(`/api/create/theme-vars?${key}`, {
          signal: ctrl.signal,
        });
        const data = (await res.json()) as {
          vars?: Record<string, string>;
          fontHrefs?: string[];
          error?: string;
        };
        if (!res.ok || !data.vars) return;
        if (data.fontHrefs?.length) ensurePreviewFontLinks(data.fontHrefs);
        if (!cancelled) setRemote(data.vars);
      } catch {
        /* aborted or network — keep prior vars */
      }
    })();
    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [key, theme]);

  if (!theme) return {};
  // Local fonts + radius last so they always win (instant UX)
  return { ...remote, ...local.vars };
}
