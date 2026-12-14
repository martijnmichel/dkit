/**
 * After recipe site overlay, re-apply shadcn create Theme Tokens + fonts.
 * `writeRecipeSite` copies recipe globals/layout and wipes preset colors/fonts;
 * this restores what `shadcn init --preset` would have left (Theme Tokens + next/font).
 *
 * Theme Tokens = `:root` / `.dark` blocks from ui.shadcn.com → Theme → Copy Theme
 * (`cssVars.light` / `cssVars.dark`), not `@theme` alone.
 */
import fs from "node:fs";
import path from "node:path";
import { decodePreset, isPresetCode } from "shadcn/preset";
import type { Framework } from "@dkit/shared";
import {
  isKnownShadcnPreset,
  runShadcnForApply,
} from "./shadcn.js";

export type ShadcnInitCssVars = {
  light?: Record<string, string>;
  dark?: Record<string, string>;
  theme?: Record<string, string>;
};

export type ShadcnInitPayload = {
  cssVars?: ShadcnInitCssVars;
  registryDependencies?: string[];
  config?: { style?: string };
};

/** Named style defaults (matches ui.shadcn.com create presets). */
const NAMED_STYLE_INIT: Record<
  string,
  {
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
  }
> = {
  nova: {
    style: "nova",
    baseColor: "neutral",
    theme: "neutral",
    chartColor: "neutral",
    font: "geist",
    fontHeading: "inherit",
    iconLibrary: "lucide",
    radius: "default",
    menuColor: "default",
    menuAccent: "subtle",
  },
  vega: {
    style: "vega",
    baseColor: "neutral",
    theme: "neutral",
    chartColor: "neutral",
    font: "inter",
    fontHeading: "inherit",
    iconLibrary: "lucide",
    radius: "default",
    menuColor: "default",
    menuAccent: "subtle",
  },
  maia: {
    style: "maia",
    baseColor: "neutral",
    theme: "neutral",
    chartColor: "neutral",
    font: "figtree",
    fontHeading: "inherit",
    iconLibrary: "hugeicons",
    radius: "default",
    menuColor: "default",
    menuAccent: "subtle",
  },
  lyra: {
    style: "lyra",
    baseColor: "neutral",
    theme: "neutral",
    chartColor: "neutral",
    font: "jetbrains-mono",
    fontHeading: "inherit",
    iconLibrary: "phosphor",
    radius: "default",
    menuColor: "default",
    menuAccent: "subtle",
  },
  mira: {
    style: "mira",
    baseColor: "neutral",
    theme: "neutral",
    chartColor: "neutral",
    font: "inter",
    fontHeading: "inherit",
    iconLibrary: "hugeicons",
    radius: "default",
    menuColor: "default",
    menuAccent: "subtle",
  },
  luma: {
    style: "luma",
    baseColor: "neutral",
    theme: "neutral",
    chartColor: "neutral",
    font: "inter",
    fontHeading: "inherit",
    iconLibrary: "lucide",
    radius: "default",
    menuColor: "default",
    menuAccent: "subtle",
  },
  sera: {
    style: "sera",
    baseColor: "taupe",
    theme: "taupe",
    chartColor: "taupe",
    font: "noto-sans",
    fontHeading: "playfair-display",
    iconLibrary: "lucide",
    radius: "default",
    menuColor: "default",
    menuAccent: "subtle",
  },
  rhea: {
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
  },
};

function initQueryFromFields(fields: Record<string, string>): string {
  const q = new URLSearchParams({ base: "base", ...fields });
  return `https://ui.shadcn.com/init?${q}`;
}

function fieldsFromDecoded(decoded: Record<string, unknown>): Record<string, string> {
  return {
    style: String(decoded.style ?? "nova"),
    baseColor: String(decoded.baseColor ?? "neutral"),
    theme: String(decoded.theme ?? decoded.baseColor ?? "neutral"),
    chartColor: String(
      decoded.chartColor ?? decoded.theme ?? decoded.baseColor ?? "neutral",
    ),
    font: String(decoded.font ?? "inter"),
    fontHeading: String(decoded.fontHeading ?? "inherit"),
    iconLibrary: String(decoded.iconLibrary ?? "lucide"),
    radius: String(decoded.radius ?? "default"),
    menuColor: String(decoded.menuColor ?? "default"),
    menuAccent: String(decoded.menuAccent ?? "subtle"),
  };
}

/** Resolve `--shadcn-preset` (name | opaque code | init URL) → init URL. */
export function resolveShadcnInitUrl(preset: string): string {
  const raw = preset.trim();
  if (!raw) throw new Error("empty shadcn preset");

  if (/^https?:\/\//i.test(raw)) {
    const u = new URL(raw);
    if (!u.searchParams.has("base")) u.searchParams.set("base", "base");
    return u.toString();
  }

  if (isKnownShadcnPreset(raw)) {
    const fields = NAMED_STYLE_INIT[raw];
    if (!fields) throw new Error(`unknown shadcn style: ${raw}`);
    return initQueryFromFields(fields);
  }

  if (isPresetCode(raw)) {
    const decoded = decodePreset(raw) as Record<string, unknown> | null;
    if (decoded && typeof decoded === "object" && decoded.style) {
      return initQueryFromFields(fieldsFromDecoded(decoded));
    }
  }

  // Opaque / unknown — try as create preset query (shadcn may accept it)
  return `https://ui.shadcn.com/init?preset=${encodeURIComponent(raw)}&base=base`;
}

export async function fetchShadcnInit(
  preset: string,
): Promise<ShadcnInitPayload> {
  const url = resolveShadcnInitUrl(preset);
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`shadcn init fetch failed (${res.status}): ${url}`);
  }
  return (await res.json()) as ShadcnInitPayload;
}

function findGlobalsCss(projectRoot: string): string | null {
  for (const rel of [
    "app/globals.css",
    "src/app/globals.css",
    "app/global.css",
    "src/app/global.css",
  ]) {
    const abs = path.join(projectRoot, rel);
    if (fs.existsSync(abs)) return abs;
  }
  return null;
}

/** Parse `--name: value;` decls inside a CSS rule. */
function parseCssDecls(blockBody: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /--([a-zA-Z0-9-_]+)\s*:\s*([^;]+);/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(blockBody))) {
    out[m[1]!] = m[2]!.trim();
  }
  return out;
}

function extractCssBlock(source: string, selector: string): Record<string, string> | null {
  const re = new RegExp(
    `${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`,
    "m",
  );
  const m = source.match(re);
  if (!m?.[1]) return null;
  const decls = parseCssDecls(m[1]);
  return Object.keys(decls).length ? decls : null;
}

/**
 * Snapshot Theme Tokens from globals before `writeRecipeSite` (interactive init).
 */
export function snapshotShadcnThemeTokens(
  projectRoot: string,
): ShadcnInitCssVars | null {
  const file = findGlobalsCss(projectRoot);
  if (!file) return null;
  const src = fs.readFileSync(file, "utf8");
  const light = extractCssBlock(src, ":root");
  const dark = extractCssBlock(src, ".dark");
  if (!light && !dark) return null;
  return {
    ...(light ? { light } : {}),
    ...(dark ? { dark } : {}),
  };
}

/** Replace or insert a CSS rule block for `selector { … }`. */
function upsertCssBlock(
  source: string,
  selector: string,
  decls: Record<string, string>,
): string {
  if (!Object.keys(decls).length) return source;
  const body = Object.entries(decls)
    .map(([k, v]) => `  --${k.replace(/^--/, "")}: ${v};`)
    .join("\n");
  const block = `${selector} {\n${body}\n}`;
  const re = new RegExp(
    `${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{[^}]*\\}`,
    "m",
  );
  if (re.test(source)) return source.replace(re, block);
  return `${source.trimEnd()}\n\n${block}\n`;
}

/** Ensure recipe `--font-display` tracks shadcn heading/sans. */
function ensureFontDisplayAlias(source: string): string {
  if (/--font-display\s*:/.test(source)) {
    return source.replace(
      /--font-display\s*:\s*[^;]+;/,
      "--font-display: var(--font-heading);",
    );
  }
  if (/@theme\s+inline\s*\{/.test(source)) {
    return source.replace(
      /@theme\s+inline\s*\{/,
      "@theme inline {\n  --font-display: var(--font-heading);",
    );
  }
  return source;
}

/**
 * Inject Theme Tokens (`:root` / `.dark`) from init cssVars into globals.css.
 * Same block ui.shadcn.com → Theme → Copy Theme.
 */
export function applyShadcnThemeTokens(
  projectRoot: string,
  cssVars: ShadcnInitCssVars,
): { patched?: string; skipped?: string } {
  const file = findGlobalsCss(projectRoot);
  if (!file) return { skipped: "globals.css not found" };
  let src = fs.readFileSync(file, "utf8");
  if (cssVars.light && Object.keys(cssVars.light).length) {
    src = upsertCssBlock(src, ":root", cssVars.light);
  }
  if (cssVars.dark && Object.keys(cssVars.dark).length) {
    src = upsertCssBlock(src, ".dark", cssVars.dark);
  }
  src = ensureFontDisplayAlias(src);
  fs.writeFileSync(file, src, "utf8");
  return { patched: path.relative(projectRoot, file) };
}

function fontDepsFromInit(payload: ShadcnInitPayload): string[] {
  const deps = payload.registryDependencies ?? [];
  return deps.filter(
    (d) =>
      d === "font" || d.startsWith("font-") || d.startsWith("font-heading-"),
  );
}

/**
 * Full re-apply after recipe site write: Theme Tokens into globals + font registry items.
 */
export async function reapplyShadcnPresetAfterSite(opts: {
  projectRoot: string;
  framework: Framework;
  preset: string;
  log: (message: string) => void;
}): Promise<{ ok: boolean; error?: string }> {
  const preset = opts.preset.trim();
  if (!preset) return { ok: true };

  let payload: ShadcnInitPayload;
  try {
    opts.log(`Fetching shadcn Theme Tokens for preset…`);
    payload = await fetchShadcnInit(preset);
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    };
  }

  if (payload.cssVars) {
    const tokens = applyShadcnThemeTokens(opts.projectRoot, payload.cssVars);
    if (tokens.patched) {
      opts.log(`Applied shadcn Theme Tokens → ${tokens.patched}`);
    }
  }

  const fonts = fontDepsFromInit(payload);
  if (fonts.length) {
    opts.log(`Applying shadcn fonts: ${fonts.join(", ")}`);
    const add = runShadcnForApply(opts.projectRoot, opts.framework, [
      "add",
      ...fonts,
      "--yes",
      "--overwrite",
    ]);
    if (!add.ok) {
      return {
        ok: false,
        error: `${add.command} failed (exit ${add.status})`,
      };
    }
  }

  // Alias again in case font add rewrote @theme
  const file = findGlobalsCss(opts.projectRoot);
  if (file) {
    const src = fs.readFileSync(file, "utf8");
    const next = ensureFontDisplayAlias(src);
    if (next !== src) fs.writeFileSync(file, next, "utf8");
  }

  return { ok: true };
}
