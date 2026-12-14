import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import type { Framework } from "@dkit/shared";

/** shadcn-vue ≥2.8 pulls undici@8, which needs Node zlib zstd (Node ≥22.15; engines 22.19+). */
const SHADCN_VUE_MIN_NODE = "22.19.0";

export type ShadcnPrimitiveBase = "radix" | "base";

function uiDirCandidates(projectRoot: string): string[] {
  return [
    path.join(projectRoot, "components", "ui"),
    path.join(projectRoot, "src", "components", "ui"),
  ];
}

export function hasShadcnConfig(projectRoot: string): boolean {
  return fs.existsSync(path.join(projectRoot, "components.json"));
}

export function readShadcnComponentsJson(
  projectRoot: string,
): { style?: string } | null {
  const file = path.join(projectRoot, "components.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as { style?: string };
  } catch {
    return null;
  }
}

/**
 * Map components.json `style` → composition API.
 * - `base-*` (e.g. base-nova) → Base UI (`render` / `nativeButton`)
 * - `radix-*`, `new-york`, `default`, … → Radix (`asChild`)
 */
export function detectShadcnPrimitiveBase(
  projectRoot: string,
): ShadcnPrimitiveBase {
  const style = readShadcnComponentsJson(projectRoot)?.style ?? "";
  if (style.startsWith("base-") || style === "base") return "base";
  return "radix";
}

/**
 * Registry blocks are authored with Radix `asChild` / Accordion `type`.
 * For Base UI shadcn styles, rewrite composition APIs.
 */
export function adaptShadcnBlockSource(
  source: string,
  primitive: ShadcnPrimitiveBase,
): string {
  if (primitive !== "base") return source;
  return rewriteAccordionType(rewriteAsChildToRender(source));
}

/** Radix Accordion `type="multiple"|"single"` → Base UI `multiple` boolean. */
function rewriteAccordionType(source: string): string {
  return source
    .replace(
      /<Accordion\b([^>]*?)\s+type=(?:"multiple"|\{"multiple"\})/g,
      "<Accordion$1 multiple",
    )
    .replace(
      /<Accordion\b([^>]*?)\s+type=(?:"single"|\{"single"\})/g,
      "<Accordion$1",
    );
}

function rewriteAsChildToRender(source: string): string {
  // Any PascalCase host with `asChild` (Button, Badge, SheetTrigger, …).
  const openRe = /<([A-Z][A-Za-z0-9]*)\b/g;
  let out = "";
  let cursor = 0;
  let m: RegExpExecArray | null;

  while ((m = openRe.exec(source))) {
    const start = m.index;
    const comp = m[1]!;
    const afterName = start + m[0].length;
    const openEnd = findTagEnd(source, afterName);
    if (openEnd < 0) continue;

    const openInner = source.slice(afterName, openEnd);
    if (!/\basChild\b/.test(openInner)) continue;

    const selfClosing = source[openEnd - 1] === "/";
    if (selfClosing) continue;

    const props = openInner.replace(/\basChild\b/g, "").replace(/\s+/g, " ").trim();
    const afterOpen = openEnd + 1;
    const child = parseChildElement(source, afterOpen);
    if (!child) continue;

    const closeRe = new RegExp(`^\\s*<\\/${comp}>`);
    const closeMatch = source.slice(child.end).match(closeRe);
    if (!closeMatch) continue;
    const end = child.end + closeMatch[0].length;

    out += source.slice(cursor, start);
    const renderEl = child.selfClosing
      ? `<${child.tag}${child.attrs ? ` ${child.attrs}` : ""} />`
      : `<${child.tag}${child.attrs ? ` ${child.attrs}` : ""} />`;
    // Always self-close the render element; move text children onto Button/Badge.
    const native = comp === "Button" ? " nativeButton={false}" : "";
    const propsStr = props ? ` ${props}` : "";
    const body = child.children.trim();
    out += body
      ? `<${comp}${propsStr} render={${renderEl}}${native}>\n  ${body}\n</${comp}>`
      : `<${comp}${propsStr} render={${renderEl}}${native} />`;

    cursor = end;
    openRe.lastIndex = end;
  }

  out += source.slice(cursor);
  return out;
}

/** Index of `>` that ends the opening tag, respecting strings/braces. */
function findTagEnd(source: string, from: number): number {
  let depthBrace = 0;
  let inStr: string | null = null;
  for (let i = from; i < source.length; i++) {
    const ch = source[i]!;
    const prev = source[i - 1];
    if (inStr) {
      if (ch === inStr && prev !== "\\") inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inStr = ch;
      continue;
    }
    if (ch === "{") depthBrace++;
    else if (ch === "}") depthBrace--;
    else if (ch === ">" && depthBrace === 0) return i;
  }
  return -1;
}

function parseChildElement(
  source: string,
  from: number,
): {
  tag: string;
  attrs: string;
  children: string;
  selfClosing: boolean;
  end: number;
} | null {
  const ws = source.slice(from).match(/^\s*/)?.[0].length ?? 0;
  const start = from + ws;
  if (source[start] !== "<") return null;
  const tagMatch = source.slice(start).match(/^<([A-Za-z][\w.]*)/);
  if (!tagMatch) return null;
  const tag = tagMatch[1]!;
  const afterName = start + tagMatch[0].length;
  const tagEnd = findTagEnd(source, afterName);
  if (tagEnd < 0) return null;
  const attrs = source.slice(afterName, tagEnd).replace(/\/\s*$/, "").trim();
  const selfClosing = source[tagEnd - 1] === "/";
  if (selfClosing) {
    return { tag, attrs, children: "", selfClosing: true, end: tagEnd + 1 };
  }
  const close = `</${tag}>`;
  const closeAt = source.indexOf(close, tagEnd + 1);
  if (closeAt < 0) return null;
  return {
    tag,
    attrs,
    children: source.slice(tagEnd + 1, closeAt),
    selfClosing: false,
    end: closeAt + close.length,
  };
}

export function resolveShadcnUiDir(projectRoot: string): string | null {
  for (const dir of uiDirCandidates(projectRoot)) {
    if (fs.existsSync(dir)) return dir;
  }
  if (hasShadcnConfig(projectRoot)) {
    try {
      const cfg = JSON.parse(
        fs.readFileSync(path.join(projectRoot, "components.json"), "utf8"),
      ) as { aliases?: { ui?: string } };
      const uiAlias = cfg.aliases?.ui ?? "@/components/ui";
      const rel = uiAlias.replace(/^@\//, "");
      const abs = path.join(projectRoot, rel);
      if (fs.existsSync(abs)) return abs;
      const srcAbs = path.join(projectRoot, "src", rel.replace(/^src\//, ""));
      if (fs.existsSync(srcAbs)) return srcAbs;
      return abs;
    } catch {
      /* fall through */
    }
  }
  return null;
}

export function listInstalledShadcnComponents(projectRoot: string): Set<string> {
  const dir = resolveShadcnUiDir(projectRoot);
  const found = new Set<string>();
  if (!dir || !fs.existsSync(dir)) return found;
  for (const name of fs.readdirSync(dir)) {
    const base = name.replace(/\.(tsx|ts|jsx|js|vue)$/, "");
    if (base && base !== "index") found.add(base);
  }
  return found;
}

function shadcnBinName(framework: Framework): string {
  return framework === "nuxt" ? "shadcn-vue" : "shadcn";
}

function shadcnPackage(framework: Framework): string {
  return framework === "nuxt" ? "shadcn-vue@latest" : "shadcn@latest";
}

/** Current Node can run shadcn-vue@latest (undici@8 / zstd). */
export function nodeSupportsShadcnVueLatest(): boolean {
  return typeof zlib.createZstdDecompress === "function";
}

function resolveLocalShadcnBin(
  projectRoot: string,
  framework: Framework,
): string | null {
  const bin = path.join(
    projectRoot,
    "node_modules",
    ".bin",
    shadcnBinName(framework),
  );
  return fs.existsSync(bin) ? bin : null;
}

function withSilentFlag(args: string[]): string[] {
  if (args.includes("--silent") || args.includes("-s")) return args;
  // Keep interactive init noisy (TTY questions); mute preset/defaults/add.
  const interactiveInit =
    args[0] === "init" &&
    !args.includes("--yes") &&
    !args.includes("--defaults") &&
    !args.includes("--preset") &&
    !args.includes("-p");
  if (interactiveInit) return args;
  return [...args, "--silent"];
}

function runShadcn(
  projectRoot: string,
  framework: Framework,
  args: string[],
): { ok: boolean; command: string; status: number | null } {
  const quietArgs = withSilentFlag(args);
  const interactiveInit =
    quietArgs[0] === "init" &&
    !quietArgs.includes("--yes") &&
    !quietArgs.includes("--defaults") &&
    !quietArgs.includes("--silent") &&
    !quietArgs.includes("-s");

  const local = resolveLocalShadcnBin(projectRoot, framework);
  if (local) {
    const command = `${shadcnBinName(framework)} ${quietArgs.join(" ")}`;
    const res = spawnSync(local, quietArgs, {
      cwd: projectRoot,
      stdio: interactiveInit ? "inherit" : ["ignore", "pipe", "pipe"],
      shell: false,
      encoding: "utf8",
      env: process.env,
    });
    if (res.status !== 0 && !interactiveInit) {
      const detail = [res.stderr, res.stdout]
        .filter((s): s is string => Boolean(s?.trim()))
        .join("\n")
        .trim()
        .slice(-600);
      return {
        ok: false,
        command: detail ? `${command}\n${detail}` : command,
        status: res.status,
      };
    }
    return { ok: res.status === 0, command, status: res.status };
  }

  const pkg = shadcnPackage(framework);
  // Interactive `shadcn init` needs a real TTY (no npx --yes).
  const fullArgs = interactiveInit
    ? [pkg, ...quietArgs]
    : ["--yes", pkg, ...quietArgs];
  const command = `npx ${fullArgs.join(" ")}`;
  const res = spawnSync("npx", fullArgs, {
    cwd: projectRoot,
    stdio: interactiveInit ? "inherit" : ["ignore", "pipe", "pipe"],
    shell: false,
    encoding: "utf8",
    env: process.env,
  });
  if (res.status !== 0 && !interactiveInit) {
    const detail = [res.stderr, res.stdout]
      .filter((s): s is string => Boolean(s?.trim()))
      .join("\n")
      .trim()
      .slice(-600);
    return {
      ok: false,
      command: detail ? `${command}\n${detail}` : command,
      status: res.status,
    };
  }
  return { ok: res.status === 0, command, status: res.status };
}

/** Public for post-site font re-apply (`shadcn add font-*`). */
export function runShadcnForApply(
  projectRoot: string,
  framework: Framework,
  args: string[],
): { ok: boolean; command: string; status: number | null } {
  return runShadcn(projectRoot, framework, args);
}

function shadcnFailureHint(
  framework: Framework,
  command: string,
  status: number | null,
): string {
  const base = `${command} failed (exit ${status}).`;
  if (framework === "nuxt" && !nodeSupportsShadcnVueLatest()) {
    return (
      `${base}\n` +
      `shadcn-vue requires Node.js >= ${SHADCN_VUE_MIN_NODE} (current ${process.version}). ` +
      `Upgrade Node, then re-run — or init shadcn-vue manually and re-run dkit add.`
    );
  }
  return `${base} Install shadcn manually, then re-run.`;
}

/** Named shadcn create styles (pass to `shadcn init --preset`). */
export const SHADCN_PRESET_OPTIONS = [
  { value: "nova", label: "Nova", hint: "compact · shadcn --defaults" },
  { value: "vega", label: "Vega", hint: "classic" },
  { value: "sera", label: "Sera", hint: "editorial" },
  { value: "maia", label: "Maia", hint: "rounded · spacious" },
  { value: "luma", label: "Luma", hint: "soft · polished" },
  { value: "rhea", label: "Rhea", hint: "compact Luma" },
  { value: "lyra", label: "Lyra", hint: "boxy · mono" },
  { value: "mira", label: "Mira", hint: "dense" },
] as const;

export type ShadcnPresetId = (typeof SHADCN_PRESET_OPTIONS)[number]["value"];

export const DEFAULT_SHADCN_PRESET: ShadcnPresetId = "nova";

export function isKnownShadcnPreset(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  return SHADCN_PRESET_OPTIONS.some((o) => o.value === v);
}

export type ResolveShadcnPresetResult =
  | { mode: "preset"; preset: string }
  | { mode: "defaults" }
  | { mode: "interactive" };

/**
 * Resolve `--shadcn-preset` for `dkit create` / `dkit init`.
 * - Flag → apply that preset
 * - `--yes` / force without flag → `shadcn init --defaults`
 * - Interactive without flag → forward to `shadcn init` (TTY questions)
 */
export function resolveShadcnPreset(opts: {
  flag?: string | null;
  yes?: boolean;
}): ResolveShadcnPresetResult {
  const flag = opts.flag?.trim() || "";
  if (flag) return { mode: "preset", preset: flag };
  if (opts.yes) return { mode: "defaults" };
  return { mode: "interactive" };
}

export type EnsureShadcnComponentsOpts = {
  /** Named preset, opaque code, or init URL for `shadcn init --preset`. */
  preset?: string;
  /**
   * How to init when components.json is missing.
   * - preset: use `opts.preset` (required)
   * - defaults: `shadcn init --defaults --force` (--yes path)
   * - interactive: bare `shadcn init` (TTY)
   */
  initMode?: "preset" | "defaults" | "interactive";
};

/**
 * Run `shadcn init` when components.json is missing (even with no components to add).
 * Used by `dkit init` so shadcn is set up immediately — not deferred to first add.
 */
export function ensureShadcnInitialized(
  projectRoot: string,
  framework: Framework,
  log: (message: string) => void,
  opts: EnsureShadcnComponentsOpts = {},
): { ok: boolean; error?: string; skipped?: boolean } {
  if (framework !== "next" && framework !== "nuxt") {
    return {
      ok: false,
      error: `shadcn auto-install is only supported for next/nuxt (got ${framework})`,
    };
  }

  if (
    framework === "nuxt" &&
    !resolveLocalShadcnBin(projectRoot, framework) &&
    !nodeSupportsShadcnVueLatest()
  ) {
    return {
      ok: false,
      error:
        `shadcn-vue requires Node.js >= ${SHADCN_VUE_MIN_NODE} (current ${process.version}). ` +
        `Upgrade Node, then re-run dkit add.`,
    };
  }

  if (hasShadcnConfig(projectRoot)) {
    log(`shadcn already initialized (${detectShadcnPrimitiveBase(projectRoot)})`);
    return { ok: true, skipped: true };
  }

  const preset = opts.preset?.trim() || "";
  const mode =
    opts.initMode ?? (preset.length > 0 ? "preset" : "defaults");
  let initArgs: string[];
  let label: string;
  if (mode === "preset") {
    if (!preset) {
      return {
        ok: false,
        error: "shadcn initMode=preset requires a --shadcn-preset value",
      };
    }
    initArgs = ["init", "--preset", preset, "--force", "--yes"];
    label = `init --preset ${preset}`;
  } else if (mode === "interactive") {
    initArgs = ["init"];
    label = "init (interactive)";
  } else {
    initArgs = ["init", "--defaults", "--force"];
    label = "init --defaults";
  }
  log(
    framework === "nuxt"
      ? `shadcn-vue not found — running ${label}…`
      : `shadcn/ui not found — running ${label}…`,
  );
  const init = runShadcn(projectRoot, framework, initArgs);
  if (!init.ok) {
    return {
      ok: false,
      error: shadcnFailureHint(framework, init.command, init.status),
    };
  }
  return { ok: true };
}

/**
 * Ensure shadcn is initialized and required components exist.
 * Auto-runs `shadcn init --preset …` (or `--defaults`) then `shadcn add … -y` when missing.
 * Leaves installed components as-is (Base UI or Radix per components.json).
 */
export function ensureShadcnComponents(
  projectRoot: string,
  framework: Framework,
  needed: string[],
  log: (message: string) => void,
  opts: EnsureShadcnComponentsOpts = {},
): { ok: boolean; error?: string } {
  const unique = [...new Set(needed.map((c) => c.trim()).filter(Boolean))];
  if (!unique.length) return { ok: true };

  const initialized = ensureShadcnInitialized(
    projectRoot,
    framework,
    log,
    opts,
  );
  if (!initialized.ok) {
    return { ok: false, error: initialized.error };
  }

  const installed = listInstalledShadcnComponents(projectRoot);
  const missing = unique.filter((c) => !installed.has(c));
  if (!missing.length) {
    log(
      `shadcn components ok (${unique.join(", ")}; ${detectShadcnPrimitiveBase(projectRoot)})`,
    );
    return { ok: true };
  }

  log(`Adding shadcn components: ${missing.join(", ")}`);
  const add = runShadcn(projectRoot, framework, [
    "add",
    ...missing,
    "--yes",
    "--overwrite",
  ]);
  if (!add.ok) {
    return {
      ok: false,
      error: shadcnFailureHint(framework, add.command, add.status),
    };
  }

  const after = listInstalledShadcnComponents(projectRoot);
  const stillMissing = missing.filter((c) => !after.has(c));
  if (stillMissing.length) {
    const nuxtBuildUi = path.join(projectRoot, ".nuxt", "components", "ui");
    const landedInBuildDir =
      framework === "nuxt" &&
      stillMissing.some((c) =>
        fs.existsSync(path.join(nuxtBuildUi, c)),
      );
    return {
      ok: false,
      error: landedInBuildDir
        ? `shadcn-vue wrote UI into .nuxt/ instead of components/ui. ` +
          `Your Nuxt \`@\` alias is resolving to the build dir — remove a custom ` +
          `alias like \`{ "@": "." }\` from nuxt.config (use Nuxt defaults), ` +
          `run \`nuxi prepare\`, then re-run dkit add. Missing: ${stillMissing.join(", ")}`
        : `shadcn add finished but still missing: ${stillMissing.join(", ")}`,
    };
  }

  return { ok: true };
}
