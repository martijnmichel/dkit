import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  deployRailwayFront,
  provisionRailwayDirectusApi,
  type ProvisionProgress,
} from "@dkit/provision";
import { findLicense, licenseHasProduct } from "@/lib/registry/licenses";
import { DIRECTUS_CORE_COLLECTIONS_LIMIT } from "@/lib/directus-limits";
import { getRecipe, isPremiumRecipe } from "@/lib/recipes";
import { writeMinimalNextApp } from "./minimal-next";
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
    message: event.message,
    url: event.url,
  });
  writeCreateJob(job);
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
    const hostBase = {
      provider: "railway" as const,
      projectId: provisioned.projectId,
      environmentId: provisioned.environmentId,
      services: { directus: provisioned.serviceId },
      dashboardUrl: provisioned.dashboardUrl,
    };

    writeProjectBundle(projectOut, {
      recipeId: input.recipeId,
      theme,
      presetForCli,
      projectName: job.projectName,
      cmsUrl: provisioned.url,
      token: provisioned.token,
      adminEmail: provisioned.adminEmail,
      adminPassword: provisioned.adminPassword,
      dashboardUrl: provisioned.dashboardUrl,
      host: hostBase,
      multilocales: Boolean(input.multilocales),
      directusLicenseKey: input.directusLicenseKey?.trim() || undefined,
      dkitLicenseKey: input.licenseKey?.trim() || undefined,
    });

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
      message: "Deploying Next stub (+ source zip) to Railway…",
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

    // Refresh handoff with web service id (no need to re-zip for download — zip already on site)
    writeProjectBundle(projectOut, {
      recipeId: input.recipeId,
      theme,
      presetForCli,
      projectName: job.projectName,
      cmsUrl: provisioned.url,
      token: provisioned.token,
      adminEmail: provisioned.adminEmail,
      adminPassword: provisioned.adminPassword,
      dashboardUrl: provisioned.dashboardUrl,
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
      directusLicenseKey: input.directusLicenseKey?.trim() || undefined,
      dkitLicenseKey: input.licenseKey?.trim() || undefined,
    });

    current = readCreateJob(id);
    if (!current) return;

    const siteUrl = front.url.replace(/\/$/, "");
    const zipUrl = `${siteUrl}/dkit-source.zip`;
    const createFlags = [
      input.recipeId,
      ".",
      "--yes",
      `--url ${provisioned.url}`,
      `--token ${provisioned.token}`,
      ...(input.multilocales ? ["--multilocale"] : []),
      ...(input.directusLicenseKey?.trim()
        ? [`--directus-license-key ${input.directusLicenseKey.trim()}`]
        : []),
    ].join(" ");
    const cliHint = [
      input.licenseKey?.trim()
        ? `npx @kurbo/dkit login --key ${input.licenseKey.trim()}`
        : null,
      `npx @kurbo/dkit create ${createFlags}`,
      `npx shadcn@latest apply --preset ${JSON.stringify(presetForCli)}`,
      `npx @kurbo/dkit deploy`,
    ]
      .filter(Boolean)
      .join("\n");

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
      message: "CMS + Next live. Download the zip from your Railway site URL.",
      url: zipUrl,
    });

    // Drop local staging zip — durable copy is on Railway
    try {
      fs.rmSync(stagingZip, { force: true });
    } catch {
      /* ignore */
    }
  } catch (e) {
    const current = readCreateJob(id);
    if (!current) return;
    current.status = "failed";
    current.error = e instanceof Error ? e.message : String(e);
    appendStep(current, {
      step: "done",
      message: current.error,
    });
  }
}

function writeProjectBundle(
  outDir: string,
  opts: {
    recipeId: string;
    theme: CreateThemeState;
    presetForCli: string;
    projectName: string;
    cmsUrl: string;
    token: string;
    adminEmail: string;
    adminPassword?: string;
    dashboardUrl: string;
    host: {
      provider: "railway";
      projectId: string;
      environmentId: string;
      services: { directus: string; web?: string };
      dashboardUrl: string;
    };
    multilocales?: boolean;
    directusLicenseKey?: string;
    dkitLicenseKey?: string;
  },
): void {
  fs.mkdirSync(outDir, { recursive: true });
  writeMinimalNextApp(outDir, {
    projectName: opts.projectName,
    recipeId: opts.recipeId,
    themeStyle: opts.theme.style,
    cmsUrl: opts.cmsUrl,
  });

  const primaryNote = opts.theme.primaryOverride.trim()
    ? `\nPrimary override used in create preview: \`${opts.theme.primaryOverride}\` — set \`--primary\` in your CSS after apply if needed.\n`
    : "";

  fs.writeFileSync(
    path.join(outDir, "README.md"),
    `# ${opts.projectName}

Generated by [dkit](https://dkit.run/create/) on ${new Date().toISOString()}.

## What is ready

- **Directus**: ${opts.cmsUrl}
- **Next stub** (same Railway project)
- Dashboard: ${opts.dashboardUrl}
- Admin: \`${opts.adminEmail}\`${opts.adminPassword ? ` / \`${opts.adminPassword}\`` : ""}
- Source zip (this tree): \`/dkit-source.zip\` on the site URL after deploy

## Finish the recipe

\`\`\`bash
${opts.dkitLicenseKey ? `npx @kurbo/dkit login --key ${opts.dkitLicenseKey}\n` : ""}npx @kurbo/dkit create ${opts.recipeId} . --yes --url ${opts.cmsUrl} --token ${opts.token}${opts.multilocales ? " --multilocale" : ""}${opts.directusLicenseKey ? ` --directus-license-key ${opts.directusLicenseKey}` : ""}
npx shadcn@latest apply --preset ${opts.presetForCli}
npx @kurbo/dkit deploy
\`\`\`
${primaryNote}
## Theme

\`\`\`
--preset ${opts.presetForCli}
\`\`\`

Style \`${opts.theme.style}\` · base \`${opts.theme.baseColor}\` · radius \`${opts.theme.radius}\`.
`,
  );

  fs.writeFileSync(
    path.join(outDir, ".env.local"),
    `DIRECTUS_URL=${opts.cmsUrl}
DIRECTUS_TOKEN=${opts.token}
`,
  );

  fs.writeFileSync(
    path.join(outDir, "dkit.json"),
    JSON.stringify(
      {
        version: 1,
        framework: "next",
        recipe: opts.recipeId,
        multilocale: Boolean(opts.multilocales),
        ui: {
          kit: "shadcn",
          style: opts.theme.style,
          shadcnPreset: opts.presetForCli,
          theme: {
            style: opts.theme.style,
            baseColor: opts.theme.baseColor,
            theme: opts.theme.theme,
            chartColor: opts.theme.chartColor,
            font: opts.theme.font,
            fontHeading: opts.theme.fontHeading,
            iconLibrary: opts.theme.iconLibrary,
            radius: opts.theme.radius,
            menuColor: opts.theme.menuColor,
            menuAccent: opts.theme.menuAccent,
            presetCode: opts.theme.presetCode || undefined,
            primaryOverride: opts.theme.primaryOverride || undefined,
          },
        },
        host: opts.host,
      },
      null,
      2,
    ),
  );

  fs.writeFileSync(
    path.join(outDir, "create.json"),
    JSON.stringify(
      {
        recipeId: opts.recipeId,
        projectName: opts.projectName,
        cmsUrl: opts.cmsUrl,
        dashboardUrl: opts.dashboardUrl,
        adminEmail: opts.adminEmail,
        multilocales: Boolean(opts.multilocales),
        preset: opts.presetForCli,
        theme: opts.theme,
        generatedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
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
