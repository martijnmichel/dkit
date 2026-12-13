export const PREVIEW_STYLES = [
  "nova",
  "sera",
  "luma",
  "vega",
  "maia",
  "rhea",
  "lyra",
  "mira",
] as const;

export type PreviewStyle = (typeof PREVIEW_STYLES)[number];

export function normalizeStyle(raw: string | undefined | null): PreviewStyle {
  const v = (raw ?? "").trim().toLowerCase();
  if ((PREVIEW_STYLES as readonly string[]).includes(v)) {
    return v as PreviewStyle;
  }
  return "nova";
}

/** Recipe default style from recipe.json shadcnPreset when present. */
export const RECIPE_DEFAULT_STYLE: Record<string, PreviewStyle> = {
  blog: "sera",
  artist: "luma",
  business: "vega",
  restaurant: "maia",
  influencer: "rhea",
};
