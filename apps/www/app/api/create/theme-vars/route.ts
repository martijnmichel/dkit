import { NextResponse } from "next/server";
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

/** Color tokens shadcn init puts in cssVars.light — also mirror as --color-* for TW. */
const COLOR_KEYS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
] as const;

/**
 * Proxy ui.shadcn.com/init → CSS variables + font faces for create/docs morph preview.
 * Maps baseColor / theme / chartColor / radius / font / fontHeading.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const style = url.searchParams.get("style") || "nova";
    const baseColor = url.searchParams.get("baseColor") || "neutral";
    const theme = url.searchParams.get("theme") || baseColor;
    const chartColor = url.searchParams.get("chartColor") || theme;
    const radius =
      RADIUS[url.searchParams.get("radius") || "default"] || "default";
    const font = url.searchParams.get("font") || "inter";
    const fontHeading = url.searchParams.get("fontHeading") || "inherit";
    const iconLibrary = url.searchParams.get("iconLibrary") || "lucide";
    const menuColor = url.searchParams.get("menuColor") || "default";
    const menuAccent = url.searchParams.get("menuAccent") || "subtle";

    const qs = new URLSearchParams({
      style,
      baseColor,
      theme,
      chartColor,
      radius,
      font,
      fontHeading,
      iconLibrary,
      menuColor,
      menuAccent,
      base: "base",
    });

    const res = await fetch(`https://ui.shadcn.com/init?${qs}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `shadcn init failed (${res.status})` },
        { status: 502 },
      );
    }
    const json = (await res.json()) as {
      cssVars?: {
        light?: Record<string, string>;
        dark?: Record<string, string>;
        theme?: Record<string, string>;
      };
    };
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

    // Tailwind @theme maps --color-* → utilities; set both so nested scopes win.
    for (const key of COLOR_KEYS) {
      const val = vars[`--${key}`];
      if (val) vars[`--color-${key}`] = val;
    }

    const bodyFont = resolvePreviewFont(font);
    const headingFont =
      fontHeading === "inherit" || !fontHeading
        ? bodyFont
        : resolvePreviewFont(fontHeading);

    vars["--font-sans"] = bodyFont.family;
    vars["--font-heading"] = headingFont.family;
    // Recipe display headings (dkit-font-display) follow heading preset
    vars["--font-display"] = headingFont.family;

    // Full radius scale into morph scope so rounded-md/lg/xl track Radius.
    // Prefer init's --radius when present; always derive --radius-* locally.
    const scale = radiusScaleVars(radius);
    if (!vars["--radius"]) {
      vars["--radius"] = scale["--radius"]!;
    }
    for (const [k, v] of Object.entries(scale)) {
      if (k === "--radius") continue;
      vars[k] = v;
    }

    const fontHrefs = [bodyFont.href, headingFont.href].filter(
      (h): h is string => Boolean(h),
    );

    return NextResponse.json({
      vars,
      fontHrefs: [...new Set(fontHrefs)],
      style: `base-${style}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
