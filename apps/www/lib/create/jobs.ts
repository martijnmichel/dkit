import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { installRecipeProject } from "@dkit/install";
import { readProjectConfig, writeProjectConfig } from "@dkit/install/lib/write-files.js";
import {
  deployRailwayFront,
  provisionRailwayDirectusApi,
  type ProvisionProgress,
} from "@dkit/provision";
import { findLicense, licenseHasProduct } from "@/lib/registry/licenses";
import { DIRECTUS_CORE_COLLECTIONS_LIMIT } from "@/lib/directus-limits";
import { getRecipe, isPremiumRecipe } from "@/lib/recipes";
import { sanitizeCreateProgressMessage } from "./progress-sanitize";
import {
  ensureRecipeSourceCache,
  materializeRecipeSourceCache,
} from "./recipe-source-cache";
import {
  DEFAULT_CREATE_THEME,
  resolvePresetForCli,
  type CreateThemeState,
} from "./themes";

/** Job metadata TTL on www (progress only — zip lives on Railway). */
export const CREATE_JOB_TTL_MS = 6 * 60 * 60 * 1000;

export type CreateJobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed";

export type CreateJobStep = {
  at: string;
  step: string;
  message: string;
  url?: string;
};

export type CreateJobResult = {
  cmsUrl: string;
  siteUrl?: string;
  /** Served from Railway Next `public/dkit-source.zip` */
  zipUrl?: string;
  dashboardUrl: string;
  adminEmail: string;
  adminPassword?: string;
  cliHint: string;
};

export type CreateJob = {
  id: string;
  status: CreateJobStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  recipeId: string;
  projectName: string;
  steps: CreateJobStep[];
  error?: string;
  result?: CreateJobResult;
};

export type CreateJobInput = {
  recipeId: string;
  projectName?: string;
  railwayToken: string;
  licenseKey?: string;
  directusLicenseKey?: string;
  adminEmail?: string;
  multilocales?: boolean;
  theme?: CreateThemeState;
};

function jobsRoot(): string {
  const fromEnv = process.env.DKIT_CREATE_JOBS_DIR?.trim();
  if (fromEnv) return fromEnv;
  return path.join(process.cwd(), ".data", "create-jobs");
}

function jobDir(id: string): string {
  return path.join(jobsRoot(), id);
}

function metaPath(id: string): string {
  return path.join(jobDir(id), "job.json");
}

function ensureJobsRoot(): void {
  fs.mkdirSync(jobsRoot(), { recursive: true });
}

function randomId(): string {
  return `cj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function cleanupExpiredCreateJobs(): void {
  ensureJobsRoot();
  const now = Date.now();
  for (const name of fs.readdirSync(jobsRoot())) {
    const meta = path.join(jobsRoot(), name, "job.json");
    if (!fs.existsSync(meta)) continue;
    try {
      const job = JSON.parse(fs.readFileSync(meta, "utf8")) as CreateJob;
      if (new Date(job.expiresAt).getTime() <= now) {
        fs.rmSync(path.join(jobsRoot(), name), {
          recursive: true,
          force: true,
        });
      }
    } catch {
      /* ignore corrupt */
    }
  }
}

export function readCreateJob(id: string): CreateJob | null {
  cleanupExpiredCreateJobs();
  const file = metaPath(id);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as CreateJob;
  } catch {
    return null;
  }
}

function writeCreateJob(job: CreateJob): void {
  ensureJobsRoot();
  fs.mkdirSync(jobDir(job.id), { recursive: true });
  job.updatedAt = new Date().toISOString();
  fs.writeFileSync(metaPath(job.id), JSON.stringify(job, null, 2));
}

function appendStep(
  job: CreateJob,
  event: ProvisionProgress | { step: string; message: string; url?: string },
): void {
  job.steps.push({
    at: new Date().toISOString(),
    step: event.step,
    message: sanitizeCreateProgressMessage(event.message),
    url: event.url,
  });
  writeCreateJob(job);
}

/** Drop heavy local artifacts; keep job.json for status polling. */
function cleanupJobArtifacts(id: string): void {
  const root = jobDir(id);
  for (const name of ["workdir", "project", "dkit-source.zip"]) {
    try {
      fs.rmSync(path.join(root, name), { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}

async function assertPremiumAccess(
  recipeId: string,
  licenseKey: string | undefined,
): Promise<void> {
  const recipe = getRecipe(recipeId);
  if (!recipe) throw new Error(`Unknown recipe "${recipeId}"`);
  if (!isPremiumRecipe(recipe)) return;
  const product =
    recipe.access?.product ??
    (recipeId === "restaurant" ? "recipe-restaurant" : undefined);
  if (!product) {
    throw new Error(
      `Recipe "${recipeId}" is premium but has no product id — contact support.`,
    );
  }
  const key = licenseKey?.trim();
  if (!key) {
    throw new Error("This recipe requires a license key. Buy or paste one first.");
  }
  const license = await findLicense(key);
  if (!license) throw new Error("Invalid license key");
  if (!licenseHasProduct(license, product)) {
    throw new Error(
      `License does not include ${product}. Buy the recipe or unlock that product.`,
    );
  }
}

function assertDirectusLicenseHeadroom(
  recipeId: string,
  multilocales: boolean,
  directusLicenseKey: string | undefined,
): void {
  const recipe = getRecipe(recipeId);
  if (!recipe) return;
  const needs =
    recipe.directusLicense === "required" ||
    (recipe.directusLicense === "multilocale" && multilocales);
  if (!needs) return;
  if (directusLicenseKey?.trim()) return;
  const tables = multilocales
    ? recipe.collectionsMultilocale
    : recipe.collectionsMono;
  throw new Error(
    `Directus Core allows ${DIRECTUS_CORE_COLLECTIONS_LIMIT} collections; this install needs ~${tables}. Pass a Directus license key (OIG: https://directus.com/oig) or disable multilocales.`,
  );
}

export function startCreateJob(input: CreateJobInput): CreateJob {
  cleanupExpiredCreateJobs();
  const recipe = getRecipe(input.recipeId);
  if (!recipe) throw new Error(`Unknown recipe "${input.recipeId}"`);
  if (!input.railwayToken?.trim()) {
    throw new Error("Connect Railway first");
  }

  const id = randomId();
  const now = new Date();
  const job: CreateJob = {
    id,
    status: "queued",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + CREATE_JOB_TTL_MS).toISOString(),
    recipeId: input.recipeId,
    projectName:
      input.projectName?.trim() ||
      `dkit-${input.recipeId}-${now.getTime().toString(36).slice(-4)}`,
    steps: [],
  };
  writeCreateJob(job);

  void runCreateJob(job.id, input).catch(() => undefined);

  return job;
}

async function runCreateJob(id: string, input: CreateJobInput): Promise<void> {
  const job = readCreateJob(id);
  if (!job) return;
  job.status = "running";
  writeCreateJob(job);

  const theme: CreateThemeState = {
    ...DEFAULT_CREATE_THEME,
    ...(input.theme ?? {}),
  };
  const presetForCli = resolvePresetForCli(theme);

  try {
    await assertPremiumAccess(input.recipeId, input.licenseKey);
    assertDirectusLicenseHeadroom(
      input.recipeId,
      Boolean(input.multilocales),
      input.directusLicenseKey,
    );

    const workdir = path.join(jobDir(id), "workdir");
    fs.mkdirSync(workdir, { recursive: true });

    appendStep(job, {
      step: "auth",
      message: "Connected — provisioning Directus on your Railway…",
    });

    const provisioned = await provisionRailwayDirectusApi(
      {
        workdir,
        name: job.projectName,
        adminEmail: input.adminEmail?.trim() || undefined,
        onProgress: (event) => {
          const current = readCreateJob(id);
          if (!current) return;
          appendStep(current, event);
        },
      },
      { token: input.railwayToken.trim(), interactiveAuth: false },
    );

    let current = readCreateJob(id);
    if (!current) return;

    const projectOut = path.join(jobDir(id), "project");
    fs.mkdirSync(projectOut, { recursive: true });
    const hostBase = {
      provider: "railway" as const,
      projectId: provisioned.projectId,
      environmentId: provisioned.environmentId,
      services: { directus: provisioned.serviceId },
      dashboardUrl: provisioned.dashboardUrl,
    };

    // Same install pipeline as CLI `dkit create` (shared @dkit/install).
    const monorepoCandidates = [
      path.resolve(process.cwd(), "../.."), // apps/www → monorepo
      process.cwd(),
      process.env.DKIT_MONOREPO_ROOT?.trim() || "",
    ].filter(Boolean);
    for (const root of monorepoCandidates) {
      if (fs.existsSync(path.join(root, "packages/registry/registry.json"))) {
        process.env.DKIT_MONOREPO_ROOT = root;
        break;
      }
    }

    appendStep(current, {
      step: "scaffold",
      message: "Preparing recipe source…",
    });

    // Cache Next+UI by recipe+preset; per job only swaps Directus env + schema/seed.
    const { cacheDir, hit } = await ensureRecipeSourceCache({
      recipeId: input.recipeId,
      preset: presetForCli,
      multilocales: Boolean(input.multilocales),
      onProgress: (message) => {
        const j = readCreateJob(id);
        if (!j) return;
        appendStep(j, { step: "cache", message });
      },
    });
    materializeRecipeSourceCache(cacheDir, projectOut);
    appendStep(readCreateJob(id) ?? current, {
      step: "scaffold",
      message: hit
        ? "Cached recipe source — wiring your Directus…"
        : "Recipe source ready — wiring your Directus…",
    });

    await installRecipeProject({
      projectRoot: projectOut,
      recipeId: input.recipeId,
      url: provisioned.url,
      token: provisioned.token,
      preset: presetForCli,
      multilocales: Boolean(input.multilocales),
      seed: true,
      force: true,
      scaffold: false,
      directusLicenseKey: input.directusLicenseKey?.trim() || undefined,
      onProgress: (ev) => {
        const j = readCreateJob(id);
        if (!j) return;
        appendStep(j, { step: ev.step, message: ev.message });
      },
    });

    mergeProjectHostMeta(projectOut, {
      recipeId: input.recipeId,
      presetForCli,
      theme,
      host: hostBase,
      multilocales: Boolean(input.multilocales),
      licenseKey: input.licenseKey?.trim(),
    });

    current = readCreateJob(id);
    if (!current) return;

    appendStep(current, {
      step: "zip",
      message: "Packaging source zip for Railway public/…",
    });

    // Zip BEFORE adding the zip into public/ (avoid nesting).
    const stagingZip = path.join(jobDir(id), "dkit-source.zip");
    zipDirectory(projectOut, stagingZip);
    const publicDir = path.join(projectOut, "public");
    fs.mkdirSync(publicDir, { recursive: true });
    fs.copyFileSync(stagingZip, path.join(publicDir, "dkit-source.zip"));

    appendStep(current, {
      step: "deploy",
      message: "Deploying recipe site to Railway…",
    });

    const front = await deployRailwayFront({
      projectRoot: projectOut,
      token: input.railwayToken.trim(),
      interactiveAuth: false,
      projectName: job.projectName,
      host: hostBase,
      onProgress: (event) => {
        const j = readCreateJob(id);
        if (!j) return;
        appendStep(j, event);
      },
    });

    mergeProjectHostMeta(projectOut, {
      recipeId: input.recipeId,
      presetForCli,
      theme,
      host: {
        provider: "railway",
        projectId: front.host.projectId,
        environmentId: front.host.environmentId,
        services: {
          directus: provisioned.serviceId,
          ...(front.host.services.web
            ? { web: front.host.services.web }
            : {}),
        },
        dashboardUrl: front.host.dashboardUrl ?? provisioned.dashboardUrl,
      },
      multilocales: Boolean(input.multilocales),
      licenseKey: input.licenseKey?.trim(),
    });

    current = readCreateJob(id);
    if (!current) return;

    const siteUrl = front.url.replace(/\/$/, "");
    const zipUrl = `${siteUrl}/dkit-source.zip`;
    const cliHint = [
      `cd ${job.projectName}`,
      `pnpm install && pnpm dev`,
      `# CMS: ${provisioned.url}`,
      `# Source zip: ${zipUrl}`,
    ].join("\n");

    current.status = "succeeded";
    current.result = {
      cmsUrl: provisioned.url,
      siteUrl: front.url,
      zipUrl,
      dashboardUrl: provisioned.dashboardUrl,
      adminEmail: provisioned.adminEmail,
      adminPassword: provisioned.adminPassword,
      cliHint,
    };
    appendStep(current, {
      step: "done",
      message: "Recipe site + Directus live on Railway.",
      url: siteUrl,
    });

    // Durable zip is on Railway; drop local workdir / project / staging zip.
    cleanupJobArtifacts(id);
  } catch (e) {
    const current = readCreateJob(id);
    if (!current) return;
    current.status = "failed";
    current.error = sanitizeCreateProgressMessage(
      e instanceof Error ? e.message : String(e),
    );
    appendStep(current, {
      step: "done",
      message: current.error,
    });
    cleanupJobArtifacts(id);
  }
}

/** Merge Railway host + theme metadata into dkit.json after shared install. */
function mergeProjectHostMeta(
  outDir: string,
  opts: {
    recipeId: string;
    presetForCli: string;
    theme: CreateThemeState;
    host: {
      provider: "railway";
      projectId: string;
      environmentId: string;
      services: { directus: string; web?: string };
      dashboardUrl: string;
    };
    multilocales?: boolean;
    licenseKey?: string;
  },
): void {
  const existing = readProjectConfig(outDir);
  if (!existing) return;
  writeProjectConfig(outDir, {
    ...existing,
    recipe: opts.recipeId,
    multilocale: Boolean(opts.multilocales),
    shadcnPreset: opts.presetForCli,
    ...(opts.licenseKey ? { licenseKey: opts.licenseKey } : {}),
    host: opts.host,
  });
}

function zipDirectory(sourceDir: string, zipPath: string): void {
  if (fs.existsSync(zipPath)) fs.rmSync(zipPath, { force: true });
  const zipBin = spawnSync("zip", ["-r", "-q", zipPath, "."], {
    cwd: sourceDir,
    encoding: "utf8",
  });
  if (zipBin.status === 0 && fs.existsSync(zipPath)) return;

  const tarPath = zipPath.replace(/\.zip$/i, ".tar.gz");
  const tar = spawnSync("tar", ["-czf", tarPath, "-C", sourceDir, "."], {
    encoding: "utf8",
  });
  if (tar.status !== 0 || !fs.existsSync(tarPath)) {
    throw new Error(
      `Could not create archive (${zipBin.stderr || tar.stderr || "zip/tar failed"})`,
    );
  }
  fs.renameSync(tarPath, zipPath);
}

export function publicJobView(job: CreateJob): CreateJob {
  return job;
}
