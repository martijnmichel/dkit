/**
 * ui.shadcn.com/init rejects incompatible combos (base×theme/chart, bad fonts, menus).
 * Coerce before fetch and filter Theme/Chart pickers to match shadcn's
 * `getThemesForBaseColor` rule.
 *
 * Keep this module free of imports from `./themes` (themes imports coerce).
 */

/** Base palette names — other bases cannot be used as theme/chart for a different base. */
export const BASE_COLOR_NAMES = new Set([
  "neutral",
  "zinc",
  "stone",
  "slate",
  "gray",
  "mauve",
  "olive",
  "mist",
  "taupe",
]);

const VALID_MENU_COLORS = new Set([
  "default",
  "inverted",
  "default-translucent",
  "inverted-translucent",
]);

export type InitColorParams = {
  baseColor: string;
  theme: string;
  chartColor: string;
};

export type InitPresetFields = {
  style: string;
  baseColor: string;
  theme: string;
  chartColor: string;
  font: string;
  fontHeading: string;
  iconLibrary: string;
  radius: string;
  menuColor: string;
  menuAccent: string;
};

/**
 * Same rule as shadcn `getThemesForBaseColor`: a theme is allowed if it equals
 * the base name, or it is not itself a base-palette name (hue accents always ok).
 */
export function isThemeAllowedForBase(baseColor: string, theme: string): boolean {
  const base = baseColor || "neutral";
  const t = theme || base;
  return t === base || !BASE_COLOR_NAMES.has(t);
}

/** Filter option lists for Theme / Chart menus. */
export function themesForBaseColor(
  baseColor: string,
  allThemes: readonly string[],
): string[] {
  return allThemes.filter((name) => isThemeAllowedForBase(baseColor, name));
}

/** Pick a theme shadcn init accepts for this base. */
export function coerceThemeForBase(baseColor: string, theme: string): string {
  const base = baseColor || "neutral";
  const t = theme || base;
  if (isThemeAllowedForBase(base, t)) return t;
  return base;
}

/** Pick a chart color that shadcn init accepts for this base. */
export function coerceChartColorForBase(
  baseColor: string,
  theme: string,
  chartColor: string,
): string {
  const base = baseColor || "neutral";
  const themeVal = coerceThemeForBase(base, theme);
  const chart = chartColor || themeVal || base;
  if (isThemeAllowedForBase(base, chart)) return chart;
  return themeVal;
}

export function coerceInitColorParams(p: InitColorParams): InitColorParams {
  const baseColor = p.baseColor || "neutral";
  const theme = coerceThemeForBase(baseColor, p.theme);
  return {
    baseColor,
    theme,
    chartColor: coerceChartColorForBase(baseColor, theme, p.chartColor),
  };
}

/** Fallback chart colors to try when init still 400s. */
export function chartColorFallbacks(
  baseColor: string,
  theme: string,
  chartColor: string,
): string[] {
  const coerced = coerceChartColorForBase(baseColor, theme, chartColor);
  const out: string[] = [];
  for (const c of [coerced, theme, baseColor, "blue", "lime"]) {
    if (c && isThemeAllowedForBase(baseColor, c) && !out.includes(c)) {
      out.push(c);
    }
  }
  return out;
}

/** Body font cannot be `inherit` — init enum rejects it. Heading may stay inherit. */
export function coerceFontForInit(font: string): string {
  const f = (font || "inter").trim();
  if (!f || f === "inherit") return "inter";
  return f;
}

export function coerceMenuColorForInit(menuColor: string): string {
  const m = (menuColor || "default").trim();
  if (VALID_MENU_COLORS.has(m)) return m;
  return "default";
}

export type CoercedInitPreset = InitPresetFields & {
  /** True when any field changed vs the request. */
  changed: boolean;
};

/** Full preset coercion for /api/create/theme-vars + form heal. */
export function coerceInitPreset(
  raw: Partial<InitPresetFields>,
): CoercedInitPreset {
  const style = raw.style?.trim() || "rhea";
  const baseColor = raw.baseColor?.trim() || "neutral";
  const theme = coerceThemeForBase(baseColor, raw.theme?.trim() || baseColor);
  const chartColor = coerceChartColorForBase(
    baseColor,
    theme,
    raw.chartColor?.trim() || theme,
  );
  const font = coerceFontForInit(raw.font || "inter");
  const fontHeading =
    !raw.fontHeading?.trim() || raw.fontHeading.trim() === "inherit"
      ? "inherit"
      : raw.fontHeading.trim();
  const iconLibrary = raw.iconLibrary?.trim() || "lucide";
  const radius = raw.radius?.trim() || "default";
  const menuColor = coerceMenuColorForInit(raw.menuColor || "default");
  const menuAccent = raw.menuAccent?.trim() === "bold" ? "bold" : "subtle";

  const next: InitPresetFields = {
    style,
    baseColor,
    theme,
    chartColor,
    font,
    fontHeading,
    iconLibrary,
    radius,
    menuColor,
    menuAccent,
  };

  const changed =
    next.theme !== (raw.theme || "") ||
    next.chartColor !== (raw.chartColor || "") ||
    next.font !== (raw.font || "") ||
    next.menuColor !== (raw.menuColor || "default");

  return { ...next, changed };
}
