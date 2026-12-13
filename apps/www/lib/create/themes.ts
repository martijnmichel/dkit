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
    base: "base",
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
