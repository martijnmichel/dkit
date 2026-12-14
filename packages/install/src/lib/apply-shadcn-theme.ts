/**
 * After recipe site overlay, re-apply shadcn create Theme Tokens + fonts.
 * `writeRecipeSite` copies recipe globals/layout and wipes preset colors/fonts;
 * this restores what `shadcn init --preset` would have left (Theme Tokens + next/font).
 *
 * Theme Tokens = `:root` / `.dark` blocks from ui.shadcn.com → Theme → Copy Theme
 * (`cssVars.light` / `cssVars.dark`), not `@theme` alone.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { decodePreset, isPresetCode } from "shadcn/preset";
import type { Framework } from "@dkit/shared";
import {
  isKnownShadcnPreset,
  runShadcnForApply,
} from "./shadcn.js";

const requireFromHere = createRequire(import.meta.url);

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

export type LayoutFontSnapshot = {
  /** Full `import { … } from "next/font/google"` line */
  importLine: string;
  /** `const x = Font({ … })` blocks that bind --font-* */
  consts: string[];
  /** Const names whose `.variable` should land on `<html>` */
  names: string[];
};

/** Capture next/font bindings before recipe layout overwrites them. */
export function snapshotLayoutFonts(
  projectRoot: string,
): LayoutFontSnapshot | null {
  const file = findAppLayout(projectRoot);
  if (!file) return null;
  return extractLayoutFontPieces(fs.readFileSync(file, "utf8"));
}

function extractLayoutFontPieces(src: string): LayoutFontSnapshot | null {
  if (!/next\/font\/google/.test(src)) return null;
  const importMatch = src.match(
    /import\s*\{[^}]+\}\s*from\s*["']next\/font\/google["']\s*;?/,
  );
  if (!importMatch) return null;

  const consts: string[] = [];
  const names: string[] = [];
  const constRe =
    /const\s+(\w+)\s*=\s*[A-Za-z0-9_]+\(\s*\{([^}]*)\}\s*\);?/g;
  let m: RegExpExecArray | null;
  while ((m = constRe.exec(src))) {
    if (!/variable:\s*['"]--font-/.test(m[2] ?? "")) continue;
    consts.push(m[0].trim());
    names.push(m[1]!);
  }
  if (!consts.length) return null;
  return { importLine: importMatch[0].trim(), consts, names };
}

/**
 * Re-inject snapped next/font into the font-agnostic recipe layout.
 */
export function restoreLayoutFonts(
  projectRoot: string,
  snap: LayoutFontSnapshot,
): { patched?: string; skipped?: string } {
  const file = findAppLayout(projectRoot);
  if (!file) return { skipped: "app/layout not found" };
  if (!snap.consts.length) return { skipped: "empty font snapshot" };

  let src = fs.readFileSync(file, "utf8");

  // Drop any existing next/font (should be none on font-agnostic recipes)
  src = src.replace(
    /import\s*\{[^}]+\}\s*from\s*["']next\/font\/google["']\s*;?\s*/g,
    "",
  );
  src = src.replace(
    /const\s+\w+\s*=\s*[A-Za-z0-9_]+\(\s*\{[^}]*variable:\s*['"]--font-[^'"]+['"][^}]*\}\s*\);?\s*/g,
    "",
  );

  // Insert import before globals.css (`./` or `../` for app/[locale]/layout)
  if (!src.includes("next/font/google")) {
    const globalsImport = src.match(
      /import\s+["']\.\.?\/globals\.css["']\s*;?/,
    );
    if (globalsImport?.index != null) {
      const i = globalsImport.index;
      src =
        src.slice(0, i) +
        `${snap.importLine}\n` +
        src.slice(i);
    } else {
      src = `${snap.importLine}\n${src}`;
    }
  }

  const constBlock = `${snap.consts.join("\n\n")}\n\n`;
  const insertBefore =
    src.match(/export\s+function\s+generateStaticParams/) ??
    src.match(/export\s+async\s+function\s+generateMetadata/) ??
    src.match(/export\s+default\s+async\s+function/) ??
    src.match(/export\s+default\s+function/);
  if (insertBefore?.index != null) {
    src =
      src.slice(0, insertBefore.index) +
      constBlock +
      src.slice(insertBefore.index);
  } else {
    src = `${src.trimEnd()}\n\n${constBlock}`;
  }

  const varList = snap.names.map((n) => `${n}.variable`).join(", ");
  if (/className=\{cn\(\s*"font-sans"\s*\)\}/.test(src)) {
    src = src.replace(
      /className=\{cn\(\s*"font-sans"\s*\)\}/,
      `className={cn("font-sans", ${varList})}`,
    );
  } else if (/className=\{cn\(([^)]*)\)\}/.test(src)) {
    src = src.replace(/className=\{cn\(([^)]*)\)\}/, (_full, inner: string) => {
      const cleaned = inner
        .replace(/\b\w+\.variable\s*,?\s*/g, "")
        .replace(/,\s*,/g, ",")
        .replace(/^\s*,\s*/, "")
        .replace(/,\s*$/, "")
        .trim();
      const parts = [cleaned, varList].filter(Boolean).join(", ");
      return `className={cn(${parts})}`;
    });
  } else if (/className="font-sans"/.test(src)) {
    src = src.replace(
      /className="font-sans"/,
      `className={cn("font-sans", ${varList})}`,
    );
    if (!/from ["']@\/lib\/utils["']/.test(src)) {
      src = src.replace(
        /(import\s+["']\.\/globals\.css["']\s*;?)/,
        `$1\nimport { cn } from "@/lib/utils";`,
      );
    }
  }

  fs.writeFileSync(file, src, "utf8");
  return { patched: path.relative(projectRoot, file) };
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

/** Ensure recipe `--font-display` tracks shadcn heading (fallback sans). */
function ensureFontDisplayAlias(source: string): string {
  const alias =
    "--font-display: var(--font-heading, var(--font-sans));";
  if (/--font-display\s*:/.test(source)) {
    return source.replace(/--font-display\s*:\s*[^;]+;/, alias);
  }
  if (/@theme\s+inline\s*\{/.test(source)) {
    return source.replace(
      /@theme\s+inline\s*\{/,
      `@theme inline {\n  ${alias}`,
    );
  }
  return source;
}

/**
 * Root layout that owns `<html>` / next/font.
 * Multilocale Next ≥16.3 removes `app/layout` and uses `app/[locale]/layout`
 * as the root — font re-apply must target that file.
 */
function findAppLayout(projectRoot: string): string | null {
  const candidates = [
    "app/layout.tsx",
    "app/layout.jsx",
    "app/[locale]/layout.tsx",
    "app/[locale]/layout.jsx",
    "src/app/layout.tsx",
    "src/app/layout.jsx",
    "src/app/[locale]/layout.tsx",
    "src/app/[locale]/layout.jsx",
  ].map((rel) => path.join(projectRoot, rel));

  const existing = candidates.filter((abs) => fs.existsSync(abs));
  if (!existing.length) return null;

  const withHtmlOrFonts = existing.find((abs) => {
    const src = fs.readFileSync(abs, "utf8");
    return /<html\b/.test(src) || /next\/font\/google/.test(src);
  });
  return withHtmlOrFonts ?? existing[0]!;
}

/**
 * Recipe layouts hardcode Fraunces (etc.) as `--font-display`, which wins over
 * preset heading fonts after `shadcn add font-*`. Strip those overrides and
 * drop unused `next/font/google` imports so `--font-display` aliases to heading.
 */
export function stripRecipeFontDisplayOverride(
  projectRoot: string,
): { patched?: string; skipped?: string } {
  const file = findAppLayout(projectRoot);
  if (!file) return { skipped: "app/layout not found" };
  let src = fs.readFileSync(file, "utf8");
  const original = src;

  // const display = Fraunces({ … variable: "--font-display" … });
  // Flat object only (next/font configs) — do not span other consts.
  const constRe =
    /const\s+(\w+)\s*=\s*([A-Za-z0-9_]+)\(\s*\{([^}]*)\}\s*\);?\s*/g;
  const removedConsts: string[] = [];
  const removedFonts = new Set<string>();
  src = src.replace(
    constRe,
    (full, constName: string, fontFn: string, body: string) => {
      if (!/variable:\s*['"]--font-display['"]/.test(body)) return full;
      removedConsts.push(constName);
      removedFonts.add(fontFn);
      return "";
    },
  );

  for (const name of removedConsts) {
    // cn(display.variable, …) / className={display.variable}
    src = src.replace(
      new RegExp(`\\b${name}\\.variable\\s*,\\s*`, "g"),
      "",
    );
    src = src.replace(
      new RegExp(`,\\s*${name}\\.variable\\b`, "g"),
      "",
    );
    src = src.replace(new RegExp(`\\b${name}\\.variable\\b`, "g"), "");
  }

  // Drop unused identifiers from `import { … } from "next/font/google"`
  src = src.replace(
    /import\s*\{([^}]+)\}\s*from\s*["']next\/font\/google["']\s*;?/,
    (full, inner: string) => {
      const parts = inner
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean);
      const stillUsed = parts.filter((id: string) => {
        const bare = id.replace(/\s+as\s+\w+$/, "").trim();
        if (removedFonts.has(bare)) {
          // Keep if still referenced elsewhere (e.g. shadcn reused Geist)
          const re = new RegExp(`\\b${bare}\\b`);
          const withoutImport = src.replace(full, "");
          return re.test(withoutImport);
        }
        const re = new RegExp(`\\b${bare}\\b`);
        const withoutImport = src.replace(full, "");
        return re.test(withoutImport);
      });
      if (!stillUsed.length) return "";
      return `import { ${stillUsed.join(", ")} } from "next/font/google";`;
    },
  );

  // Tidy double blanks / empty cn()
  src = src.replace(/\n{3,}/g, "\n\n");
  src = src.replace(/cn\(\s*,/g, "cn(");
  src = src.replace(/,\s*\)/g, ")");

  if (src === original) return { skipped: "no --font-display override" };
  fs.writeFileSync(file, src, "utf8");
  return { patched: path.relative(projectRoot, file) };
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

  // Recipe Fraunces `--font-display` must not override preset heading
  const layout = stripRecipeFontDisplayOverride(opts.projectRoot);
  if (layout.patched) {
    opts.log(`Aligned layout fonts → ${layout.patched}`);
  }

  // If shadcn skipped layout (syntax guard on empty/odd layouts), inject ourselves.
  if (fonts.length && layoutMissingFontDeps(opts.projectRoot, fonts)) {
    const snap = layoutFontSnapFromDeps(fonts, opts.projectRoot);
    if (snap) {
      const restored = restoreLayoutFonts(opts.projectRoot, snap);
      if (restored.patched) {
        opts.log(`Injected preset fonts into ${restored.patched}`);
      }
      stripRecipeFontDisplayOverride(opts.projectRoot);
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

/**
 * Official Next `import` ids for every font in shadcn create presets
 * (`PRESET_FONTS` / apps/v4/lib/font-definitions.ts `import` field).
 * Keep in sync when shadcn adds fonts.
 */
export const SHADCN_GOOGLE_FONT_IMPORTS: Readonly<Record<string, string>> = {
  geist: "Geist",
  inter: "Inter",
  "noto-sans": "Noto_Sans",
  "nunito-sans": "Nunito_Sans",
  figtree: "Figtree",
  roboto: "Roboto",
  raleway: "Raleway",
  "dm-sans": "DM_Sans",
  "public-sans": "Public_Sans",
  outfit: "Outfit",
  oxanium: "Oxanium",
  manrope: "Manrope",
  "space-grotesk": "Space_Grotesk",
  montserrat: "Montserrat",
  "ibm-plex-sans": "IBM_Plex_Sans",
  "source-sans-3": "Source_Sans_3",
  "instrument-sans": "Instrument_Sans",
  "jetbrains-mono": "JetBrains_Mono",
  "geist-mono": "Geist_Mono",
  "noto-serif": "Noto_Serif",
  "roboto-slab": "Roboto_Slab",
  merriweather: "Merriweather",
  lora: "Lora",
  "playfair-display": "Playfair_Display",
  "eb-garamond": "EB_Garamond",
  "instrument-serif": "Instrument_Serif",
};

/**
 * slug `ibm-plex-sans` → Next google import `IBM_Plex_Sans`.
 * Order: shadcn table → Next font-data → heuristic fallback.
 */
export function slugToGoogleFontImport(
  slug: string,
  projectRoot?: string,
): string {
  const fromShadcn = SHADCN_GOOGLE_FONT_IMPORTS[slug];
  if (fromShadcn) return fromShadcn;
  const fromNext = lookupNextGoogleFontImport(slug, projectRoot);
  if (fromNext) return fromNext;
  return slug
    .split("-")
    .map((p) => {
      if (/^\d+$/.test(p)) return p;
      if (p.length <= 3 && p === p.toLowerCase()) return p.toUpperCase();
      return p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join("_");
}

function lookupNextGoogleFontImport(
  slug: string,
  projectRoot?: string,
): string | null {
  const needle = slug.replace(/-/g, "").toLowerCase();
  if (!needle) return null;

  const candidates: string[] = [];
  if (projectRoot) {
    candidates.push(
      path.join(
        projectRoot,
        "node_modules/next/dist/compiled/@next/font/dist/google/font-data.json",
      ),
    );
  }
  try {
    const req = projectRoot
      ? createRequire(path.join(projectRoot, "package.json"))
      : requireFromHere;
    candidates.push(
      req.resolve(
        "next/dist/compiled/@next/font/dist/google/font-data.json",
      ),
    );
  } catch {
    /* next not resolvable from install package / project */
  }

  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const data = JSON.parse(fs.readFileSync(file, "utf8")) as Record<
        string,
        unknown
      >;
      const key = Object.keys(data).find(
        (k) => k.replace(/\s+/g, "").toLowerCase() === needle,
      );
      if (key) return key.replace(/ /g, "_");
    } catch {
      /* try next candidate */
    }
  }
  return null;
}

function slugToConstName(slug: string, kind: "sans" | "heading"): string {
  const base = slug
    .split("-")
    .map((p, i) =>
      i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1),
    )
    .join("");
  return kind === "heading" ? `${base}Heading` : base;
}

/** Build a layout font snapshot from init registry font deps. */
export function layoutFontSnapFromDeps(
  deps: string[],
  projectRoot?: string,
): LayoutFontSnapshot | null {
  const imports = new Set<string>();
  const consts: string[] = [];
  const names: string[] = [];

  for (const d of deps) {
    if (d.startsWith("font-heading-")) {
      const slug = d.slice("font-heading-".length);
      if (!slug || slug === "inherit") continue;
      const imp = slugToGoogleFontImport(slug, projectRoot);
      const name = slugToConstName(slug, "heading");
      imports.add(imp);
      consts.push(
        `const ${name} = ${imp}({ subsets: ["latin"], variable: "--font-heading" });`,
      );
      names.push(name);
    } else if (d.startsWith("font-") && d !== "font") {
      const slug = d.slice("font-".length);
      if (!slug) continue;
      const imp = slugToGoogleFontImport(slug, projectRoot);
      const name = slugToConstName(slug, "sans");
      imports.add(imp);
      consts.push(
        `const ${name} = ${imp}({ subsets: ["latin"], variable: "--font-sans" });`,
      );
      names.push(name);
    }
  }

  if (!consts.length) return null;
  return {
    importLine: `import { ${[...imports].join(", ")} } from "next/font/google";`,
    consts,
    names,
  };
}

function layoutMissingFontDeps(
  projectRoot: string,
  deps: string[],
): boolean {
  const file = findAppLayout(projectRoot);
  if (!file) return true;
  const src = fs.readFileSync(file, "utf8");
  for (const d of deps) {
    if (d.startsWith("font-heading-")) {
      const slug = d.slice("font-heading-".length);
      if (slug === "inherit") continue;
      const imp = slugToGoogleFontImport(slug, projectRoot);
      if (!src.includes(imp)) return true;
      if (!src.includes("--font-heading")) return true;
    } else if (d.startsWith("font-") && d !== "font") {
      const slug = d.slice("font-".length);
      const imp = slugToGoogleFontImport(slug, projectRoot);
      if (!src.includes(imp)) return true;
    }
  }
  return false;
}
