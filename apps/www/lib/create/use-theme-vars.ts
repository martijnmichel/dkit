"use client";

import { useEffect, useMemo, useState } from "react";
import type { CreateThemeState } from "@/lib/create/themes";
import {
  ensurePreviewFontLinks,
  resolvePreviewFont,
} from "@/lib/create/preview-fonts";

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

/** Optimistic font vars (no network) so typography morphs immediately. */
function fontVarsFromTheme(theme: CreateThemeState): {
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
    },
    hrefs: [body.href, heading.href].filter(Boolean) as string[],
  };
}

/** Live CSS vars from shadcn init (baseColor / theme / chartColor / fonts / …). */
export function useShadcnThemeVars(
  theme: CreateThemeState,
): Record<string, string> {
  const key = themeVarsQuery(theme);
  const localFonts = useMemo(
    () => fontVarsFromTheme(theme),
    [theme.font, theme.fontHeading],
  );
  const [remote, setRemote] = useState<Record<string, string>>({});

  useEffect(() => {
    ensurePreviewFontLinks(localFonts.hrefs);
  }, [localFonts.hrefs]);

  useEffect(() => {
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
  }, [key]);

  // Local fonts last so they always win over remote (same values, instant UX)
  return { ...remote, ...localFonts.vars };
}
