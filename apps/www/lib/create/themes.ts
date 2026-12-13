import { THEME_PRESETS, type ThemeTokens } from "@/lib/sandpack/themes";

/** Fields from `shadcn preset decode --json` (+ optional primary override). */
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
  /** Extra primary override (hex or oklch). Empty = use base palette. */
  primaryOverride: string;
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
  primaryOverride: "",
};

/** Named styles from ui.shadcn.com/create (Next / current registry). */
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

export const THEME_COLOR_OPTIONS = BASE_COLOR_OPTIONS;

export const CHART_COLOR_OPTIONS = BASE_COLOR_OPTIONS;

export const FONT_OPTIONS = [
  "inter",
  "geist",
  "geist-mono",
  "jetbrains-mono",
  "ibm-plex-sans",
  "ibm-plex-mono",
  "manrope",
  "space-grotesk",
  "inherit",
] as const;

export const FONT_HEADING_OPTIONS = FONT_OPTIONS;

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

export const MENU_COLOR_OPTIONS = ["default", "inverted", "primary"] as const;

export const MENU_ACCENT_OPTIONS = ["subtle", "bold"] as const;

const RADIUS_CSS: Record<string, string> = {
  none: "0",
  small: "0.3rem",
  default: "0.5rem",
  medium: "0.75rem",
  large: "1rem",
};

export function normalizePresetCode(raw: string): string {
  return raw
    .trim()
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

/** Init URL from form values (no opaque code) — passable to `shadcn --preset`. */
export function presetInitUrl(values: ShadcnPresetValues): string {
  const q = new URLSearchParams({
    style: values.style,
    baseColor: values.baseColor,
    theme: values.theme,
    chartColor: values.chartColor,
    font: values.font,
    fontHeading: values.fontHeading,
    iconLibrary: values.iconLibrary,
    radius: values.radius,
    menuColor: values.menuColor,
    menuAccent: values.menuAccent,
  });
  return `https://ui.shadcn.com/init?${q.toString()}`;
}

export function resolvePresetForCli(theme: CreateThemeState): string {
  const code = normalizePresetCode(theme.presetCode);
  if (code) return code;
  return presetInitUrl(theme);
}

export function shufflePresetValues(): ShadcnPresetValues {
  const pick = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(Math.random() * arr.length)]!;
  return {
    style: pick(STYLE_OPTIONS),
    baseColor: pick(BASE_COLOR_OPTIONS),
    theme: pick(THEME_COLOR_OPTIONS),
    chartColor: pick(CHART_COLOR_OPTIONS),
    font: pick(FONT_OPTIONS.filter((f) => f !== "inherit")),
    fontHeading: pick(FONT_HEADING_OPTIONS),
    iconLibrary: pick(ICON_LIBRARY_OPTIONS),
    radius: pick(RADIUS_OPTIONS),
    menuColor: pick(MENU_COLOR_OPTIONS),
    menuAccent: pick(MENU_ACCENT_OPTIONS),
  };
}

function tokensForBase(base: string): ThemeTokens {
  const key = base as keyof typeof THEME_PRESETS;
  if (key in THEME_PRESETS) return { ...THEME_PRESETS[key].tokens };
  return { ...THEME_PRESETS.neutral.tokens };
}

/** Rough luminance for hex (#rgb / #rrggbb); null if not parseable. */
function hexLuminance(color: string): number | null {
  const raw = color.trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
  if (!m) return null;
  let hex = m[1]!;
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** CSS vars for create chrome + morphable preview iframe. */
export function buildPreviewVars(theme: CreateThemeState): Record<string, string> {
  const tokens = tokensForBase(theme.baseColor || theme.theme);
  const radius = RADIUS_CSS[theme.radius] ?? RADIUS_CSS.default!;
  const vars: Record<string, string> = {
    ...tokens,
    "--radius": radius,
  };
  const primary = theme.primaryOverride.trim();
  if (primary) {
    vars["--primary"] = primary;
    vars["--ring"] = primary;
    vars["--accent"] = primary;
    const lum = hexLuminance(primary);
    if (lum != null) {
      vars["--primary-foreground"] = lum > 0.55 ? "#0a0a0a" : "#fafafa";
      vars["--accent-foreground"] = vars["--primary-foreground"];
    }
  }
  return vars;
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
  return {
    style: String(decoded.style ?? DEFAULT_PRESET_VALUES.style),
    baseColor: String(decoded.baseColor ?? DEFAULT_PRESET_VALUES.baseColor),
    theme: String(decoded.theme ?? DEFAULT_PRESET_VALUES.theme),
    chartColor: String(decoded.chartColor ?? DEFAULT_PRESET_VALUES.chartColor),
    font: String(decoded.font ?? DEFAULT_PRESET_VALUES.font),
    fontHeading: String(
      decoded.fontHeading ?? DEFAULT_PRESET_VALUES.fontHeading,
    ),
    iconLibrary: String(
      decoded.iconLibrary ?? DEFAULT_PRESET_VALUES.iconLibrary,
    ),
    radius: String(decoded.radius ?? DEFAULT_PRESET_VALUES.radius),
    menuColor: String(decoded.menuColor ?? DEFAULT_PRESET_VALUES.menuColor),
    menuAccent: String(decoded.menuAccent ?? DEFAULT_PRESET_VALUES.menuAccent),
  };
}
