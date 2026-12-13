/**
 * shadcn create Radius → base `--radius` rem (from ui.shadcn.com/init).
 * Scale ratios match apps/www/app/globals.css @theme.
 */
export const RADIUS_BASE_REM: Record<string, string> = {
  none: "0",
  small: "0.45rem",
  default: "0.625rem",
  medium: "0.625rem",
  large: "0.875rem",
};

/** Full radius token set for morph preview / scoped theme injection. */
export function radiusScaleVars(
  radiusOption: string,
): Record<string, string> {
  const base =
    RADIUS_BASE_REM[radiusOption] ?? RADIUS_BASE_REM.default ?? "0.625rem";
  return {
    "--radius": base,
    "--radius-sm": "calc(var(--radius) * 0.6)",
    "--radius-md": "calc(var(--radius) * 0.8)",
    "--radius-lg": "var(--radius)",
    "--radius-xl": "calc(var(--radius) * 1.4)",
    "--radius-2xl": "calc(var(--radius) * 1.8)",
    "--radius-3xl": "calc(var(--radius) * 2.2)",
    "--radius-4xl": "calc(var(--radius) * 2.6)",
  };
}
