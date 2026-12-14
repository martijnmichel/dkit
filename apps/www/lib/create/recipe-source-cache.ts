import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** Bump when recipe overlays / Base UI rewrite change. */
const CACHE_VERSION = "3";

function cacheRoot(): string {
  const fromEnv = process.env.DKIT_CREATE_RECIPE_CACHE_DIR?.trim();
  if (fromEnv) return fromEnv;
  return path.join(process.cwd(), ".data", "create-recipe-cache");
}

/** Stable filesystem key: recipe + preset + locale mode. */
export function recipeSourceCacheKey(opts: {
  recipeId: string;
  preset: string;
  multilocales: boolean;
}): string {
  const presetHash = createHash("sha256")
    .update(opts.preset.trim())
    .digest("hex")
    .slice(0, 16);
  const locale = opts.multilocales ? "ml" : "mono";
  const recipe = opts.recipeId.trim().replace(/[^a-zA-Z0-9._-]+/g, "_");
  return `v${CACHE_VERSION}_${recipe}_${locale}_${presetHash}`;
}

function readyMarker(dir: string): string {
  return path.join(dir, ".cache-ready");
}

function stripSecretsAndHeavyDirs(root: string): void {
  for (const name of [
    "node_modules",
    ".next",
    ".git",
    ".env",
    ".env.local",
    ".env.development.local",
  ]) {
    fs.rmSync(path.join(root, name), { recursive: true, force: true });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Ensure a reusable UI source tree exists for this recipe+preset.
 * Built once with uiOnly (no Directus); per-job copies swap env + apply schema.
 */
export async function ensureRecipeSourceCache(opts: {
  recipeId: string;
  preset: string;
  multilocales: boolean;
  onProgress?: (message: string) => void;
}): Promise<{ cacheDir: string; hit: boolean }> {
  const key = recipeSourceCacheKey(opts);
  const dir = path.join(cacheRoot(), key);
  const marker = readyMarker(dir);

  if (fs.existsSync(marker)) {
    opts.onProgress?.("Using cached recipe source…");
    return { cacheDir: dir, hit: true };
  }

  fs.mkdirSync(cacheRoot(), { recursive: true });
  const lockPath = path.join(cacheRoot(), `${key}.lock`);
  let gotLock = false;
  const lockDeadline = Date.now() + 20 * 60 * 1000;

  while (!gotLock) {
    if (fs.existsSync(marker)) {
      opts.onProgress?.("Using cached recipe source…");
      return { cacheDir: dir, hit: true };
    }
    try {
      fs.writeFileSync(lockPath, String(process.pid), { flag: "wx" });
      gotLock = true;
    } catch {
      if (Date.now() > lockDeadline) {
        throw new Error("Timed out waiting for recipe source cache");
      }
      opts.onProgress?.("Waiting for recipe source cache…");
      await sleep(1500);
    }
  }

  try {
    if (fs.existsSync(marker)) {
      return { cacheDir: dir, hit: true };
    }

    opts.onProgress?.(
      `Building recipe source cache (${opts.recipeId} + preset)…`,
    );
    const staging = path.join(cacheRoot(), `${key}.building`);
    fs.rmSync(staging, { recursive: true, force: true });
    fs.mkdirSync(staging, { recursive: true });

    const { installRecipeProject } = await import("@dkit/install");
    await installRecipeProject({
      projectRoot: staging,
      recipeId: opts.recipeId,
      preset: opts.preset,
      multilocales: opts.multilocales,
      scaffold: true,
      force: true,
      seed: false,
      uiOnly: true,
      onProgress: (ev) => opts.onProgress?.(ev.message),
    });

    stripSecretsAndHeavyDirs(staging);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.renameSync(staging, dir);
    fs.writeFileSync(
      marker,
      JSON.stringify(
        {
          recipeId: opts.recipeId,
          preset: opts.preset,
          multilocales: opts.multilocales,
          builtAt: new Date().toISOString(),
          version: CACHE_VERSION,
        },
        null,
        2,
      ),
    );
    opts.onProgress?.("Recipe source cache ready");
    return { cacheDir: dir, hit: false };
  } finally {
    try {
      fs.rmSync(lockPath, { force: true });
    } catch {
      /* ignore */
    }
  }
}

/** Copy cached sources into a job project dir (no node_modules / secrets). */
export function materializeRecipeSourceCache(
  cacheDir: string,
  projectOut: string,
): void {
  fs.mkdirSync(projectOut, { recursive: true });
  fs.cpSync(cacheDir, projectOut, {
    recursive: true,
    filter: (src) => {
      const base = path.basename(src);
      return base !== ".cache-ready" && base !== "node_modules" && base !== ".next";
    },
  });
}
