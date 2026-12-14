"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CreateThemeState, ShadcnPresetValues } from "@/lib/create/themes";
import {
  ensurePreviewFontLinks,
  resolvePreviewFont,
} from "@/lib/create/preview-fonts";
import {
  PREVIEW_COLOR_ISOLATION,
  withColorThemeAliases,
} from "@/lib/create/preview-color-isolation";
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

function coercedDiffers(
  theme: CreateThemeState,
  coerced: Partial<ShadcnPresetValues>,
): boolean {
  for (const key of [
    "theme",
    "chartColor",
    "font",
    "menuColor",
    "menuAccent",
  ] as const) {
    const next = coerced[key];
    if (next != null && next !== theme[key]) return true;
  }
  return false;
}

export type ThemeVarsCoerced = Partial<ShadcnPresetValues>;

/**
 * Live CSS vars from shadcn init (baseColor / theme / chartColor / fonts / …).
 * Pass `null` when a parent already owns the fetch (avoid duplicate requests).
 *
 * When init coerces invalid combos, `onCoerced` receives the healed fields so
 * the form can update (Theme/Chart/Font/Menu).
 *
 * Layering: isolation (block www brand green) → last fetched init vars
 * (stale-while-revalidate) → optimistic fonts/radius.
 */
export function useShadcnThemeVars(
  theme: CreateThemeState | null,
  options?: {
    onCoerced?: (coerced: ThemeVarsCoerced) => void;
  },
): Record<string, string> {
  const key = theme ? themeVarsQuery(theme) : "";
  const local = useMemo(
    () =>
      theme
        ? localVarsFromTheme(theme)
        : { vars: {}, hrefs: [] as string[] },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only fonts/radius need instant local updates
    [theme?.font, theme?.fontHeading, theme?.radius],
  );
  const [remote, setRemote] = useState<Record<string, string>>({});
  const [activeKey, setActiveKey] = useState("");
  const fetchGen = useRef(0);
  const onCoercedRef = useRef(options?.onCoerced);
  onCoercedRef.current = options?.onCoerced;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    ensurePreviewFontLinks(local.hrefs);
  }, [local.hrefs]);

  useEffect(() => {
    if (!key) return;
    const gen = ++fetchGen.current;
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
          coerced?: ThemeVarsCoerced;
        };
        if (gen !== fetchGen.current) return; // superseded
        if (!res.ok || !data.vars) return;
        if (data.fontHrefs?.length) ensurePreviewFontLinks(data.fontHrefs);
        setRemote(data.vars);
        setActiveKey(key);
        const current = themeRef.current;
        if (current && data.coerced && coercedDiffers(current, data.coerced)) {
          onCoercedRef.current?.(data.coerced);
        }
      } catch {
        /* aborted or network — keep prior remote (stale-while-revalidate) */
      }
    })();
    return () => {
      ctrl.abort();
    };
    // Only `key` — not `theme` object identity (avoids abort loops on re-render)
  }, [key]);

  return useMemo(() => {
    if (!theme) return {};
    // Keep last remote even while a new key is in flight (don't snap back to isolation)
    return withColorThemeAliases({
      ...PREVIEW_COLOR_ISOLATION,
      ...remote,
      ...local.vars,
    });
  }, [theme, remote, local.vars, activeKey]);
}
