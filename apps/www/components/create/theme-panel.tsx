"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BASE_COLOR_OPTIONS,
  CHART_COLOR_OPTIONS,
  FONT_HEADING_OPTIONS,
  FONT_OPTIONS,
  ICON_LIBRARY_OPTIONS,
  MENU_ACCENT_OPTIONS,
  MENU_COLOR_OPTIONS,
  RADIUS_OPTIONS,
  STYLE_OPTIONS,
  THEME_COLOR_OPTIONS,
  normalizePresetCode,
  presetCreateUrl,
  shufflePresetValues,
  type CreateThemeState,
  type DecodedPreset,
  type ShadcnPresetValues,
} from "@/lib/create/themes";
import { cn } from "@/lib/utils";
import { Dices, ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";

function FieldSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <select
        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {!options.includes(value) ? (
          <option value={value}>{value}</option>
        ) : null}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ThemePanel({
  theme,
  onChange,
}: {
  theme: CreateThemeState;
  onChange: (next: CreateThemeState) => void;
}) {
  const [decoding, setDecoding] = useState(false);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [presetInput, setPresetInput] = useState(
    theme.presetCode ? `--preset ${theme.presetCode}` : "",
  );

  function patchValues(partial: Partial<ShadcnPresetValues>) {
    onChange({
      ...theme,
      ...partial,
      // Clear opaque code when manually editing fields
      presetCode: "",
    });
    setPresetInput("");
  }

  async function applyPresetCode() {
    const code = normalizePresetCode(presetInput);
    if (!code) return;
    setDecoding(true);
    setDecodeError(null);
    try {
      const res = await fetch("/api/create/preset/decode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json()) as DecodedPreset & { error?: string };
      if (!res.ok) throw new Error(data.error || "Decode failed");
      onChange({
        ...theme,
        ...data.values,
        presetCode: data.code,
      });
      setPresetInput(`--preset ${data.code}`);
    } catch (e) {
      setDecodeError(e instanceof Error ? e.message : String(e));
    } finally {
      setDecoding(false);
    }
  }

  function shuffle() {
    const values = shufflePresetValues();
    onChange({ ...theme, ...values, presetCode: "" });
    setPresetInput("");
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight">Theme</h2>
        <Button type="button" variant="ghost" size="sm" onClick={shuffle}>
          <Dices className="size-3.5" />
          Shuffle
        </Button>
      </div>

      <div className="grid gap-3">
        <FieldSelect
          label="Style"
          value={theme.style}
          options={STYLE_OPTIONS}
          onChange={(style) => patchValues({ style })}
        />
        <FieldSelect
          label="Base color"
          value={theme.baseColor}
          options={BASE_COLOR_OPTIONS}
          onChange={(baseColor) => patchValues({ baseColor })}
        />
        <FieldSelect
          label="Theme"
          value={theme.theme}
          options={THEME_COLOR_OPTIONS}
          onChange={(t) => patchValues({ theme: t })}
        />
        <FieldSelect
          label="Chart color"
          value={theme.chartColor}
          options={CHART_COLOR_OPTIONS}
          onChange={(chartColor) => patchValues({ chartColor })}
        />
        <FieldSelect
          label="Heading"
          value={theme.fontHeading}
          options={FONT_HEADING_OPTIONS}
          onChange={(fontHeading) => patchValues({ fontHeading })}
        />
        <FieldSelect
          label="Font"
          value={theme.font}
          options={FONT_OPTIONS}
          onChange={(font) => patchValues({ font })}
        />
        <FieldSelect
          label="Icon library"
          value={theme.iconLibrary}
          options={ICON_LIBRARY_OPTIONS}
          onChange={(iconLibrary) => patchValues({ iconLibrary })}
        />
        <FieldSelect
          label="Radius"
          value={theme.radius}
          options={RADIUS_OPTIONS}
          onChange={(radius) => patchValues({ radius })}
        />
        <FieldSelect
          label="Menu"
          value={theme.menuColor}
          options={MENU_COLOR_OPTIONS}
          onChange={(menuColor) => patchValues({ menuColor })}
        />
        <FieldSelect
          label="Menu accent"
          value={theme.menuAccent}
          options={MENU_ACCENT_OPTIONS}
          onChange={(menuAccent) => patchValues({ menuAccent })}
        />

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Primary override
          </Label>
          <div className="flex gap-2">
            <Input
              type="color"
              className="h-9 w-12 cursor-pointer p-1"
              value={
                /^#[0-9a-fA-F]{6}$/.test(theme.primaryOverride)
                  ? theme.primaryOverride
                  : "#00c769"
              }
              onChange={(e) =>
                onChange({ ...theme, primaryOverride: e.target.value })
              }
            />
            <Input
              placeholder="#00c769 or oklch(…)"
              value={theme.primaryOverride}
              onChange={(e) =>
                onChange({ ...theme, primaryOverride: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
        <Label className="text-xs text-muted-foreground">Preset code</Label>
        <Input
          className="font-mono text-xs"
          placeholder="--preset b27GcrRo"
          value={presetInput}
          onChange={(e) => setPresetInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void applyPresetCode();
            }
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={decoding || !normalizePresetCode(presetInput)}
            onClick={() => void applyPresetCode()}
          >
            {decoding ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : null}
            Apply preset
          </Button>
          <Button type="button" size="sm" variant="outline" asChild>
            <a
              href={presetCreateUrl(
                normalizePresetCode(presetInput) || theme.presetCode,
              )}
              target="_blank"
              rel="noreferrer"
            >
              Open Preset
              <ExternalLink className="size-3.5" />
            </a>
          </Button>
        </div>
        {theme.presetCode ? (
          <p className={cn("font-mono text-[11px] text-muted-foreground")}>
            --preset {theme.presetCode}
          </p>
        ) : null}
        {decodeError ? (
          <p className="text-xs text-destructive" role="alert">
            {decodeError}
          </p>
        ) : null}
      </div>
    </section>
  );
}
