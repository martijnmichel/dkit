"use client";

import { SidebarMenuField } from "@/components/create/sidebar-menu-field";
import {
  coerceChartColorForBase,
  coerceFontForInit,
  coerceMenuColorForInit,
  coerceThemeForBase,
  themesForBaseColor,
} from "@/lib/create/coerce-init-params";
import {
  BASE_COLOR_OPTIONS,
  FONT_HEADING_OPTIONS,
  FONT_OPTIONS,
  ICON_LIBRARY_OPTIONS,
  MENU_ACCENT_OPTIONS,
  MENU_COLOR_OPTIONS,
  RADIUS_OPTIONS,
  STYLE_OPTIONS,
  THEME_COLOR_OPTIONS,
  encodeThemePresetCode,
  type CreateThemeState,
  type ShadcnPresetValues,
} from "@/lib/create/themes";
import { useEffect, useMemo, useState } from "react";

/** Rough CSS swatches for menu rows (not the live token). */
const SWATCH: Record<string, string> = {
  neutral: "#737373",
  zinc: "#71717a",
  stone: "#78716c",
  slate: "#64748b",
  gray: "#6b7280",
  mauve: "#8b7aa8",
  olive: "#6b7c5c",
  mist: "#8a9aab",
  taupe: "#8a7f72",
  amber: "#f59e0b",
  blue: "#3b82f6",
  cyan: "#06b6d4",
  emerald: "#10b981",
  fuchsia: "#d946ef",
  green: "#22c55e",
  indigo: "#6366f1",
  lime: "#84cc16",
  orange: "#f97316",
  pink: "#ec4899",
  purple: "#a855f7",
  red: "#ef4444",
  rose: "#f43f5e",
  sky: "#0ea5e9",
  teal: "#14b8a6",
  violet: "#8b5cf6",
  yellow: "#eab308",
};

function colorOptions(ids: readonly string[]) {
  return ids.map((value) => ({
    value,
    label: value,
    swatch: SWATCH[value],
  }));
}

export function ThemePanel({
  theme,
  onChange,
  openMenu: openMenuProp,
  onOpenMenu: onOpenMenuProp,
}: {
  theme: CreateThemeState;
  onChange: (next: CreateThemeState) => void;
  /** Which field menu is open (shared with recipe / deploy fields). */
  openMenu?: string | null;
  onOpenMenu?: (id: string | null) => void;
}) {
  const [localOpen, setLocalOpen] = useState<string | null>(null);
  const openMenu = openMenuProp !== undefined ? openMenuProp : localOpen;
  const onOpenMenu = onOpenMenuProp ?? setLocalOpen;

  const compatibleColors = useMemo(
    () => themesForBaseColor(theme.baseColor, THEME_COLOR_OPTIONS),
    [theme.baseColor],
  );

  function patchValues(partial: Partial<ShadcnPresetValues>) {
    const next = { ...theme, ...partial };
    next.theme = coerceThemeForBase(next.baseColor, next.theme);
    next.chartColor = coerceChartColorForBase(
      next.baseColor,
      next.theme,
      next.chartColor,
    );
    next.font = coerceFontForInit(next.font);
    next.menuColor = coerceMenuColorForInit(next.menuColor);
    onChange({
      ...next,
      presetCode: encodeThemePresetCode(next),
    });
  }

  // Heal incompatible base×theme/chart / font / menu from URL / defaults
  useEffect(() => {
    const nextTheme = coerceThemeForBase(theme.baseColor, theme.theme);
    const chartColor = coerceChartColorForBase(
      theme.baseColor,
      nextTheme,
      theme.chartColor,
    );
    const font = coerceFontForInit(theme.font);
    const menuColor = coerceMenuColorForInit(theme.menuColor);
    if (
      nextTheme !== theme.theme ||
      chartColor !== theme.chartColor ||
      font !== theme.font ||
      menuColor !== theme.menuColor
    ) {
      patchValues({ theme: nextTheme, chartColor, font, menuColor });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only heal when triad / enums change
  }, [
    theme.baseColor,
    theme.theme,
    theme.chartColor,
    theme.font,
    theme.menuColor,
  ]);

  function fieldOpen(id: string) {
    return openMenu === id;
  }
  function setFieldOpen(id: string, open: boolean) {
    onOpenMenu(open ? id : null);
  }

  return (
    <div className="space-y-2">
      <p className="mb-1 px-2.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        Theme
      </p>

      <SidebarMenuField
        label="Style"
        live
        value={theme.style}
        open={fieldOpen("style")}
        onOpenChange={(o) => setFieldOpen("style", o)}
        options={[...STYLE_OPTIONS]}
        onSelect={(style) => patchValues({ style })}
      />
      <SidebarMenuField
        label="Base color"
        live
        value={theme.baseColor}
        open={fieldOpen("baseColor")}
        onOpenChange={(o) => setFieldOpen("baseColor", o)}
        options={colorOptions(BASE_COLOR_OPTIONS)}
        onSelect={(baseColor) => patchValues({ baseColor })}
      />
      <SidebarMenuField
        label="Theme"
        live
        value={theme.theme}
        open={fieldOpen("theme")}
        onOpenChange={(o) => setFieldOpen("theme", o)}
        options={colorOptions(compatibleColors)}
        onSelect={(t) => patchValues({ theme: t })}
      />
      <SidebarMenuField
        label="Chart color"
        live
        value={theme.chartColor}
        open={fieldOpen("chartColor")}
        onOpenChange={(o) => setFieldOpen("chartColor", o)}
        options={colorOptions(compatibleColors)}
        onSelect={(chartColor) => patchValues({ chartColor })}
      />
      <SidebarMenuField
        label="Heading"
        live
        value={theme.fontHeading}
        open={fieldOpen("fontHeading")}
        onOpenChange={(o) => setFieldOpen("fontHeading", o)}
        options={[...FONT_HEADING_OPTIONS]}
        onSelect={(fontHeading) => patchValues({ fontHeading })}
      />
      <SidebarMenuField
        label="Font"
        live
        value={theme.font}
        open={fieldOpen("font")}
        onOpenChange={(o) => setFieldOpen("font", o)}
        options={[...FONT_OPTIONS]}
        onSelect={(font) => patchValues({ font })}
      />
      <SidebarMenuField
        label="Icon library"
        value={theme.iconLibrary}
        open={fieldOpen("iconLibrary")}
        onOpenChange={(o) => setFieldOpen("iconLibrary", o)}
        options={[...ICON_LIBRARY_OPTIONS]}
        onSelect={(iconLibrary) => patchValues({ iconLibrary })}
      />
      <SidebarMenuField
        label="Radius"
        live
        value={theme.radius}
        open={fieldOpen("radius")}
        onOpenChange={(o) => setFieldOpen("radius", o)}
        options={[...RADIUS_OPTIONS]}
        onSelect={(radius) => patchValues({ radius })}
      />
      {/*
        Menu color is install-only: init only sets config.menuColor; inverted /
        translucent rewrite dropdown/select/popover classes on `shadcn init`.
        Menu accent *does* change --accent CSS vars, so it streams live.
      */}
      <SidebarMenuField
        label="Menu"
        value={theme.menuColor}
        open={fieldOpen("menuColor")}
        onOpenChange={(o) => setFieldOpen("menuColor", o)}
        options={[...MENU_COLOR_OPTIONS]}
        onSelect={(menuColor) => patchValues({ menuColor })}
      />
      <SidebarMenuField
        label="Menu accent"
        live
        value={theme.menuAccent}
        open={fieldOpen("menuAccent")}
        onOpenChange={(o) => setFieldOpen("menuAccent", o)}
        options={[...MENU_ACCENT_OPTIONS]}
        onSelect={(menuAccent) => patchValues({ menuAccent })}
      />
    </div>
  );
}
