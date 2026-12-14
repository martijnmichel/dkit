import { NextResponse } from "next/server";
import {
  chartColorFallbacks,
  coerceInitPreset,
} from "@/lib/create/coerce-init-params";
import {
  PREVIEW_COLOR_ISOLATION,
  withColorThemeAliases,
} from "@/lib/create/preview-color-isolation";
import { resolvePreviewFont } from "@/lib/create/preview-fonts";
import { radiusScaleVars } from "@/lib/create/radius-scale";

export const runtime = "nodejs";

const RADIUS: Record<string, string> = {
  none: "none",
  small: "small",
  default: "default",
  medium: "medium",
  large: "large",
};

type InitJson = {
  error?: string;
  cssVars?: {
    light?: Record<string, string>;
    dark?: Record<string, string>;
    theme?: Record<string, string>;
  };
};

async function fetchShadcnInit(
  params: Record<string, string>,
): Promise<{ ok: true; json: InitJson } | { ok: false; status: number; error: string }> {
  const qs = new URLSearchParams({ ...params, base: "base" });
  const res = await fetch(`https://ui.shadcn.com/init?${qs}`, {
    headers: { accept: "application/json" },
    next: { revalidate: 3600 },
  });
  const json = (await res.json().catch(() => ({}))) as InitJson;
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: json.error || `shadcn init failed (${res.status})`,
    };
  }
  return { ok: true, json };
}

/**
 * Proxy ui.shadcn.com/init → CSS variables + font faces for create/docs morph preview.
 * Coerces incompatible base×theme/chart, fonts, menus; returns `coerced` for form heal.
 *
 * Radius: init only returns a rem in `cssVars.light.radius` for the requested
 * `radius` enum — styles do not expose a different named radius to sync from.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const coerced = coerceInitPreset({
      style: url.searchParams.get("style") || undefined,
      baseColor: url.searchParams.get("baseColor") || undefined,
      theme: url.searchParams.get("theme") || undefined,
      chartColor: url.searchParams.get("chartColor") || undefined,
      radius: RADIUS[url.searchParams.get("radius") || "default"] || "default",
      font: url.searchParams.get("font") || undefined,
      fontHeading: url.searchParams.get("fontHeading") || undefined,
      iconLibrary: url.searchParams.get("iconLibrary") || undefined,
      menuColor: url.searchParams.get("menuColor") || undefined,
      menuAccent: url.searchParams.get("menuAccent") || undefined,
    });

    const baseParams = {
      style: coerced.style,
      baseColor: coerced.baseColor,
      theme: coerced.theme,
      radius: coerced.radius,
      font: coerced.font,
      fontHeading: coerced.fontHeading,
      iconLibrary: coerced.iconLibrary,
      menuColor: coerced.menuColor,
      menuAccent: coerced.menuAccent,
    };

    let json: InitJson | null = null;
    let usedChart = coerced.chartColor;
    let usedMenu = coerced.menuColor;
    let usedMenuAccent = coerced.menuAccent;
    let lastError = "";
    for (const chartColor of chartColorFallbacks(
      coerced.baseColor,
      coerced.theme,
      coerced.chartColor,
    )) {
      const result = await fetchShadcnInit({ ...baseParams, chartColor });
      if (result.ok) {
        json = result.json;
        usedChart = chartColor;
        break;
      }
      lastError = result.error;
      // Menu variants can 400 — retry once with default menu chrome
      if (
        result.status === 400 &&
        /menu/i.test(result.error) &&
        coerced.menuColor !== "default"
      ) {
        const retry = await fetchShadcnInit({
          ...baseParams,
          menuColor: "default",
          menuAccent: "subtle",
          chartColor,
        });
        if (retry.ok) {
          json = retry.json;
          usedChart = chartColor;
          usedMenu = "default";
          usedMenuAccent = "subtle";
          break;
        }
        lastError = retry.error;
      }
      // Font enum 400 — retry with inter
      if (
        result.status === 400 &&
        /font/i.test(result.error) &&
        coerced.font !== "inter"
      ) {
        const retry = await fetchShadcnInit({
          ...baseParams,
          font: "inter",
          chartColor,
        });
        if (retry.ok) {
          json = retry.json;
          usedChart = chartColor;
          break;
        }
        lastError = retry.error;
      }
    }

    if (!json) {
      return NextResponse.json(
        { error: lastError || "shadcn init failed" },
        { status: 502 },
      );
    }
    const light = json.cssVars?.light ?? {};
    const themeVars = json.cssVars?.theme ?? {};
    const vars: Record<string, string> = {};

    for (const [k, v] of Object.entries(light)) {
      if (!v) continue;
      vars[`--${k}`] = v;
    }
    for (const [k, v] of Object.entries(themeVars)) {
      if (!v) continue;
      if (k.startsWith("--")) vars[k] = v;
      else vars[`--${k}`] = v;
    }

    const bodyFont = resolvePreviewFont(coerced.font);
    const headingFont =
      coerced.fontHeading === "inherit" || !coerced.fontHeading
        ? bodyFont
        : resolvePreviewFont(coerced.fontHeading);

    vars["--font-sans"] = bodyFont.family;
    vars["--font-heading"] = headingFont.family;
    vars["--font-display"] = headingFont.family;

    const scale = radiusScaleVars(coerced.radius);
    if (!vars["--radius"]) {
      vars["--radius"] = scale["--radius"]!;
    }
    for (const [k, v] of Object.entries(scale)) {
      if (k === "--radius") continue;
      vars[k] = v;
    }

    const mirrored = withColorThemeAliases({
      ...PREVIEW_COLOR_ISOLATION,
      ...vars,
    });

    const fontHrefs = [bodyFont.href, headingFont.href].filter(
      (h): h is string => Boolean(h),
    );

    const coercedOut = {
      style: coerced.style,
      baseColor: coerced.baseColor,
      theme: coerced.theme,
      chartColor: usedChart,
      font: coerced.font,
      fontHeading: coerced.fontHeading,
      iconLibrary: coerced.iconLibrary,
      radius: coerced.radius,
      menuColor: usedMenu,
      menuAccent: usedMenuAccent,
    };

    return NextResponse.json({
      vars: mirrored,
      fontHrefs: [...new Set(fontHrefs)],
      style: `base-${coerced.style}`,
      /** Rem from init for the requested radius enum — not a per-style named radius. */
      cssRadius: light.radius ?? null,
      coerced: coercedOut,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
