import { NextResponse } from "next/server";
import {
  chartColorFallbacks,
  coerceInitColorParams,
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
 * Coerces incompatible base×chart pairs (mist + neutral chart, etc.) and retries.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const style = url.searchParams.get("style") || "nova";
    const rawBase = url.searchParams.get("baseColor") || "neutral";
    const rawTheme = url.searchParams.get("theme") || rawBase;
    const rawChart = url.searchParams.get("chartColor") || rawTheme;
    const coerced = coerceInitColorParams({
      baseColor: rawBase,
      theme: rawTheme,
      chartColor: rawChart,
    });
    const radius =
      RADIUS[url.searchParams.get("radius") || "default"] || "default";
    const font = url.searchParams.get("font") || "inter";
    const fontHeading = url.searchParams.get("fontHeading") || "inherit";
    const iconLibrary = url.searchParams.get("iconLibrary") || "lucide";
    const menuColor = url.searchParams.get("menuColor") || "default";
    const menuAccent = url.searchParams.get("menuAccent") || "subtle";

    const baseParams = {
      style,
      baseColor: coerced.baseColor,
      theme: coerced.theme,
      radius,
      font,
      fontHeading,
      iconLibrary,
      menuColor,
      menuAccent,
    };

    let json: InitJson | null = null;
    let usedChart = coerced.chartColor;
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
        menuColor !== "default"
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

    const bodyFont = resolvePreviewFont(font);
    const headingFont =
      fontHeading === "inherit" || !fontHeading
        ? bodyFont
        : resolvePreviewFont(fontHeading);

    vars["--font-sans"] = bodyFont.family;
    vars["--font-heading"] = headingFont.family;
    vars["--font-display"] = headingFont.family;

    const scale = radiusScaleVars(radius);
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

    return NextResponse.json({
      vars: mirrored,
      fontHrefs: [...new Set(fontHrefs)],
      style: `base-${style}`,
      coerced: {
        baseColor: coerced.baseColor,
        theme: coerced.theme,
        chartColor: usedChart,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
