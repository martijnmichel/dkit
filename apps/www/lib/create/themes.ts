import { encodePreset, isPresetCode } from "shadcn/preset";
import {
  coerceChartColorForBase,
  coerceFontForInit,
  coerceMenuColorForInit,
  coerceThemeForBase,
} from "@/lib/create/coerce-init-params";

/** Fields from `shadcn preset decode --json`. */
export type ShadcnPresetValues = {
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

export type CreateThemeState = ShadcnPresetValues & {
  /** Opaque code when known (paste / decode). */
  presetCode: string;
  /**
   * @deprecated Unused in preview — colors come from baseColor / theme / chartColor
   * via ui.shadcn.com/init. Kept optional for older saved form state.
   */
  primaryOverride?: string;
};

export const DEFAULT_PRESET_VALUES: ShadcnPresetValues = {
  style: "rhea",
  baseColor: "neutral",
  theme: "neutral",
  chartColor: "neutral",
  font: "inter",
  fontHeading: "inherit",
  iconLibrary: "lucide",
  radius: "default",
  menuColor: "default",
  menuAccent: "subtle",
};

export const DEFAULT_CREATE_THEME: CreateThemeState = {
  ...DEFAULT_PRESET_VALUES,
  presetCode: "",
};

/** Named styles from ui.shadcn.com/create. */
export const STYLE_OPTIONS = [
  "nova",
  "vega",
  "sera",
  "maia",
  "luma",
  "rhea",
  "lyra",
  "mira",
] as const;

/** Neutrals for surfaces (background, border, muted, …). */
export const BASE_COLOR_OPTIONS = [
  "neutral",
  "zinc",
  "stone",
  "slate",
  "gray",
  "mauve",
  "olive",
  "mist",
  "taupe",
] as const;

/** Accent for primary / ring — neutrals or named hues. */
export const ACCENT_COLOR_OPTIONS = [
  ...BASE_COLOR_OPTIONS,
  "amber",
  "blue",
  "cyan",
  "emerald",
  "fuchsia",
  "green",
  "indigo",
  "lime",
  "orange",
  "pink",
  "purple",
  "red",
  "rose",
  "sky",
  "teal",
  "violet",
  "yellow",
] as const;

export const THEME_COLOR_OPTIONS = ACCENT_COLOR_OPTIONS;
export const CHART_COLOR_OPTIONS = ACCENT_COLOR_OPTIONS;

/** Body fonts accepted by ui.shadcn.com/init (no `inherit`). */
export const FONT_OPTIONS = [
  "inter",
  "geist",
  "geist-mono",
  "jetbrains-mono",
  "ibm-plex-sans",
  "manrope",
  "space-grotesk",
] as const;

/** Heading may inherit the body font. */
export const FONT_HEADING_OPTIONS = ["inherit", ...FONT_OPTIONS] as const;

export const ICON_LIBRARY_OPTIONS = [
  "lucide",
  "tabler",
  "hugeicons",
  "phosphor",
  "remixicon",
  "radix",
] as const;

export const RADIUS_OPTIONS = [
  "none",
  "small",
  "default",
  "medium",
  "large",
] as const;

/** Matches shadcn create menuColor enum. */
export const MENU_COLOR_OPTIONS = [
  "default",
  "inverted",
  "default-translucent",
  "inverted-translucent",
] as const;

export const MENU_ACCENT_OPTIONS = ["subtle", "bold"] as const;

export function normalizePresetCode(raw: string): string {
  return raw
    .trim()
    .replace(/^--shadcn-preset\s+/i, "")
    .replace(/^--preset\s+/i, "")
    .replace(/^preset\s+/i, "")
    .trim();
}

export function presetCreateUrl(code: string): string {
  const c = normalizePresetCode(code);
  return c
    ? `https://ui.shadcn.com/create?preset=${encodeURIComponent(c)}`
    : "https://ui.shadcn.com/create";
}

/** Init URL from form values — used by theme-vars / create UI, not DIY CLI. */
export function presetInitUrl(values: ShadcnPresetValues): string {
  const theme = coerceThemeForBase(values.baseColor, values.theme);
  const chartColor = coerceChartColorForBase(
    values.baseColor,
    theme,
    values.chartColor,
  );
  const q = new URLSearchParams({
    style: values.style,
    baseColor: values.baseColor,
    theme,
    chartColor,
    font: coerceFontForInit(values.font),
    fontHeading: values.fontHeading,
    iconLibrary: values.iconLibrary,
    radius: values.radius,
    menuColor: coerceMenuColorForInit(values.menuColor),
    menuAccent: values.menuAccent,
    base: "base",
  });
  return `https://ui.shadcn.com/init?${q.toString()}`;
}

/** Short opaque shadcn create code for the current theme fields. */
export function encodeThemePresetCode(values: ShadcnPresetValues): string {
  const theme = coerceThemeForBase(values.baseColor, values.theme);
  const chartColor = coerceChartColorForBase(
    values.baseColor,
    theme,
    values.chartColor,
  );
  return encodePreset({
    style: values.style as never,
    baseColor: values.baseColor as never,
    theme: theme as never,
    chartColor: chartColor as never,
    font: coerceFontForInit(values.font) as never,
    fontHeading: values.fontHeading as never,
    iconLibrary: values.iconLibrary as never,
    radius: values.radius as never,
    menuColor: coerceMenuColorForInit(values.menuColor) as never,
    menuAccent: values.menuAccent as never,
  });
}

/**
 * Value for `dkit create --shadcn-preset` / `shadcn init --preset`.
 * Always a short opaque code (never a long init URL — those break copy/paste).
 */
export function resolvePresetForCli(theme: CreateThemeState): string {
  const existing = normalizePresetCode(theme.presetCode);
  if (existing && isPresetCode(existing)) return existing;
  return encodeThemePresetCode(theme);
}

export type DecodedPreset = {
  code: string;
  version?: string;
  values: ShadcnPresetValues;
  url?: string;
};

export function valuesFromDecode(
  decoded: Partial<ShadcnPresetValues> & Record<string, unknown>,
): ShadcnPresetValues {
  const baseColor = String(
    decoded.baseColor ?? DEFAULT_PRESET_VALUES.baseColor,
  );
  const theme = coerceThemeForBase(
    baseColor,
    String(decoded.theme ?? DEFAULT_PRESET_VALUES.theme),
  );
  const chartRaw = String(
    decoded.chartColor ?? DEFAULT_PRESET_VALUES.chartColor,
  );
  return {
    style: String(decoded.style ?? DEFAULT_PRESET_VALUES.style),
    baseColor,
    theme,
    chartColor: coerceChartColorForBase(baseColor, theme, chartRaw),
    font: coerceFontForInit(
      String(decoded.font ?? DEFAULT_PRESET_VALUES.font),
    ),
    fontHeading: String(
      decoded.fontHeading ?? DEFAULT_PRESET_VALUES.fontHeading,
    ),
    iconLibrary: String(
      decoded.iconLibrary ?? DEFAULT_PRESET_VALUES.iconLibrary,
    ),
    radius: String(decoded.radius ?? DEFAULT_PRESET_VALUES.radius),
    menuColor: coerceMenuColorForInit(
      String(decoded.menuColor ?? DEFAULT_PRESET_VALUES.menuColor),
    ),
    menuAccent: String(decoded.menuAccent ?? DEFAULT_PRESET_VALUES.menuAccent),
  };
}
