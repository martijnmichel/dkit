/**
 * ui.shadcn.com/init rejects some baseColor × chartColor pairs, e.g.
 * `baseColor=mist` + `chartColor=neutral` → 400.
 * Coerce before fetch so Theme/Base changes still stream.
 *
 * Rule from init probes: charts that are *base palette names* only work when
 * they match `baseColor`. Theme hues (lime, blue, …) work with every base.
 * zinc/stone also reject chart=neutral even though both are “gray”.
 */

/** Chart ids that are base palettes, not theme hues. */
const BASE_NAMED_CHARTS = new Set([
  "neutral",
  "zinc",
  "stone",
  "gray",
  "slate",
  "mist",
  "mauve",
  "olive",
  "taupe",
]);

export type InitColorParams = {
  baseColor: string;
  theme: string;
  chartColor: string;
};

/** Pick a chart color that shadcn init accepts for this base. */
export function coerceChartColorForBase(
  baseColor: string,
  theme: string,
  chartColor: string,
): string {
  const base = baseColor || "neutral";
  const chart = chartColor || theme || base;
  const themeVal = theme || base;

  if (BASE_NAMED_CHARTS.has(chart) && chart !== base) {
    // Prefer the Theme hue when it isn't another base-named palette
    if (!BASE_NAMED_CHARTS.has(themeVal)) return themeVal;
    return base;
  }
  return chart;
}

export function coerceInitColorParams(p: InitColorParams): InitColorParams {
  return {
    baseColor: p.baseColor || "neutral",
    theme: p.theme || p.baseColor || "neutral",
    chartColor: coerceChartColorForBase(
      p.baseColor,
      p.theme,
      p.chartColor,
    ),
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
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}
