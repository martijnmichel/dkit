import * as p from "@clack/prompts";
import {
  createRailwayDirectusHost,
  ensureRailwayCliAuth,
  listRailwayProjectNames,
  nextAvailableRailwayProjectName,
  railwayProjectNameTaken,
  type ProvisionedDirectus,
} from "@dkit/provision";
import fs from "node:fs";
import path from "node:path";
import { upsertEnvLocal } from "./env.js";
import { readProjectConfig, writeProjectConfig } from "./write-files.js";
import { DkitProjectConfigSchema } from "@dkit/shared";
import {
  generateRailwayAdminCreds,
  type RailwayAdminCreds,
} from "./railway-creds.js";
import {
  DIRECTUS_COMPOSE_ADMIN_EMAIL,
  DIRECTUS_COMPOSE_ADMIN_PASSWORD,
  DIRECTUS_COMPOSE_DEFAULT_URL,
  DIRECTUS_COMPOSE_REL,
  directusComposeInstructions,
  writeDirectusCompose,
} from "./write-directus-compose.js";

export type DirectusSetupMode = "local" | "railway" | "existing";

export type SetupDirectusResult =
  | {
      mode: "local";
      composePath: string;
      url: string;
      token?: undefined;
      adminEmail: string;
      adminPassword: string;
      instructions: string;
    }
  | {
      mode: "railway";
      provisioned: ProvisionedDirectus;
      url: string;
      token: string;
      adminEmail: string;
      adminPassword?: string;
      dashboardUrl: string;
      creds: RailwayAdminCreds;
    };

export type SetupDirectusOpts = {
  projectRoot: string;
  mode: "local" | "railway";
  yes?: boolean;
  /** Suggested / forced Railway project name. */
  name?: string;
  adminEmail?: string;
  adminPassword?: string;
  staticToken?: string;
  /** Write DIRECTUS_URL / DIRECTUS_TOKEN when railway succeeds. */
  writeEnv?: boolean;
};

function cancelIf<T>(value: T | symbol): asserts value is T {
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(0);
  }
}

export async function setupDirectus(
  opts: SetupDirectusOpts,
): Promise<SetupDirectusResult> {
  if (opts.mode === "local") {
    return setupLocal(opts.projectRoot);
  }
  return setupRailway(opts);
}

function setupLocal(projectRoot: string): SetupDirectusResult {
  fs.mkdirSync(projectRoot, { recursive: true });
  writeDirectusCompose(projectRoot);
  return {
    mode: "local",
    composePath: DIRECTUS_COMPOSE_REL,
    url: DIRECTUS_COMPOSE_DEFAULT_URL,
    adminEmail: DIRECTUS_COMPOSE_ADMIN_EMAIL,
    adminPassword: DIRECTUS_COMPOSE_ADMIN_PASSWORD,
    instructions: directusComposeInstructions(),
  };
}

async function setupRailway(
  opts: SetupDirectusOpts,
): Promise<SetupDirectusResult> {
  const folderName = path.basename(opts.projectRoot);
  const suggested = opts.name?.trim() || folderName;

  const spin = p.spinner();
  spin.start("Railway: checking CLI login…");

  let bin: string;
  let taken: Set<string>;
  try {
    const auth = await ensureRailwayCliAuth({
      interactive: opts.yes !== true,
      cwd: opts.projectRoot,
      onProgress: (ev) => {
        if (ev.message.includes("Installing Railway CLI")) {
          spin.message(ev.message);
          return;
        }
        if (ev.step === "auth" && ev.message.includes("login")) {
          spin.stop(ev.message);
          p.log.info("Complete sign-in in the browser (Railway CLI)…");
          spin.start("Waiting for railway login…");
          return;
        }
        spin.message(ev.message);
      },
    });
    bin = auth.bin;
    spin.message("Checking existing Railway projects…");
    taken = await listRailwayProjectNames({
      bin,
      cwd: opts.projectRoot,
    });
    spin.stop("Railway CLI ready");
  } catch (e) {
    spin.stop("Railway login failed");
    throw e;
  }

  const projectName = await resolveRailwayProjectName({
    suggested,
    taken,
    yes: opts.yes,
  });

  const generated = generateRailwayAdminCreds({
    projectName,
    folderName,
  });
  const creds: RailwayAdminCreds = {
    ...generated,
    adminEmail: opts.adminEmail?.trim() || generated.adminEmail,
    adminPassword: opts.adminPassword?.trim() || generated.adminPassword,
    staticToken: opts.staticToken?.trim() || generated.staticToken,
  };

  p.note(
    [
      `Project:  ${creds.projectName}`,
      `Admin:    ${creds.adminEmail}`,
      `Password: ${creds.adminPassword}`,
      `Token:    (random static token → .env.local)`,
    ].join("\n"),
    "Directus credentials",
  );

  spin.start("Provisioning Directus on Railway…");

  try {
    const host = createRailwayDirectusHost({
      // Already authenticated above
      interactiveAuth: false,
    });
    const provisioned = await host.provision({
      workdir: opts.projectRoot,
      name: creds.projectName,
      adminEmail: creds.adminEmail,
      adminPassword: creds.adminPassword,
      staticToken: creds.staticToken,
      onProgress: (ev) => {
        if (ev.url) {
          spin.stop(ev.message);
          p.log.info(ev.url);
          spin.start("Provisioning Directus on Railway…");
          return;
        }
        spin.message(ev.message);
      },
    });

    spin.stop(`Directus ready at ${provisioned.url}`);

    if (opts.writeEnv !== false) {
      fs.mkdirSync(opts.projectRoot, { recursive: true });
      upsertEnvLocal(opts.projectRoot, {
        DIRECTUS_URL: provisioned.url,
        DIRECTUS_TOKEN: provisioned.token,
        NEXT_PUBLIC_DIRECTUS_URL: provisioned.url,
      });
    }

    writeRailwayHostToDkitJson(opts.projectRoot, {
      projectId: provisioned.projectId,
      environmentId: provisioned.environmentId,
      serviceId: provisioned.serviceId,
      dashboardUrl: provisioned.dashboardUrl,
    });

    return {
      mode: "railway",
      provisioned,
      url: provisioned.url,
      token: provisioned.token,
      adminEmail: provisioned.adminEmail,
      adminPassword: provisioned.adminPassword,
      dashboardUrl: provisioned.dashboardUrl,
      creds,
    };
  } catch (e) {
    spin.stop("Railway provisioning failed");
    throw e;
  }
}

async function resolveRailwayProjectName(opts: {
  suggested: string;
  taken: Set<string>;
  yes?: boolean;
}): Promise<string> {
  const free = nextAvailableRailwayProjectName(opts.suggested, opts.taken);

  if (opts.yes) {
    if (railwayProjectNameTaken(opts.suggested, opts.taken)) {
      p.log.info(
        `Railway project "${opts.suggested}" already exists — using "${free}"`,
      );
    }
    return free;
  }

  let initial = opts.suggested;
  if (railwayProjectNameTaken(initial, opts.taken)) {
    p.log.warn(
      `Railway project "${initial}" already exists — pick another name (suggested ${free})`,
    );
    initial = free;
  }

  for (;;) {
    const entered = await p.text({
      message: "Railway project name",
      initialValue: initial,
      validate: (v) => {
        if (!v?.trim()) return "Project name is required";
        if (railwayProjectNameTaken(v, opts.taken)) {
          const next = nextAvailableRailwayProjectName(v, opts.taken);
          return `Already exists on Railway — try "${next}"`;
        }
        return undefined;
      },
    });
    cancelIf(entered);
    const name = entered.trim();
    if (!railwayProjectNameTaken(name, opts.taken)) return name;
    initial = nextAvailableRailwayProjectName(name, opts.taken);
    p.log.warn(`"${name}" already exists — try "${initial}"`);
  }
}

function writeRailwayHostToDkitJson(
  projectRoot: string,
  ids: {
    projectId: string;
    environmentId: string;
    serviceId: string;
    dashboardUrl: string;
  },
): void {
  const existing = readProjectConfig(projectRoot);
  const config = DkitProjectConfigSchema.parse(existing ?? {});
  writeProjectConfig(projectRoot, {
    ...config,
    host: {
      provider: "railway",
      projectId: ids.projectId,
      environmentId: ids.environmentId,
      services: {
        ...config.host?.services,
        directus: ids.serviceId,
      },
      dashboardUrl: ids.dashboardUrl,
    },
  });
}

export function railwaySetupNote(
  result: Extract<SetupDirectusResult, { mode: "railway" }>,
): string {
  const lines = [
    `URL: ${result.url}`,
    `Admin: ${result.adminEmail}`,
    result.adminPassword ? `Password: ${result.adminPassword}` : null,
    `Token: written to .env.local (DIRECTUS_TOKEN)`,
    `Railway: ${result.dashboardUrl}`,
  ].filter(Boolean);
  return lines.join("\n");
}

export type RailwayFailureFallback =
  | { kind: "compose"; composePath: string }
  | { kind: "existing" }
  | { kind: "skip" };

/**
 * After Railway provisioning fails: don’t abort — offer compose / existing URL / skip.
 * `--yes` → skip (caller defers schema or exits if credentials are required).
 */
export async function promptAfterRailwayFailure(opts: {
  projectRoot: string;
  yes?: boolean;
  error: unknown;
}): Promise<RailwayFailureFallback> {
  const message =
    opts.error instanceof Error ? opts.error.message : String(opts.error);
  p.log.warn(message);
  if (opts.yes) {
    p.log.info(
      "Railway provisioning failed — continuing without hosted Directus (--yes).",
    );
    return { kind: "skip" };
  }

  const pick = await p.select({
    message: "Railway failed — how do you want to continue?",
    options: [
      {
        value: "compose" as const,
        label: "Write local Docker Compose instead",
        hint: "docker/directus/compose.yaml",
      },
      {
        value: "existing" as const,
        label: "I already have a Directus URL",
        hint: "paste URL + static admin token",
      },
      {
        value: "skip" as const,
        label: "Continue without Directus",
        hint: "frontend only — dkit create --continue later",
      },
    ],
    initialValue: "compose" as const,
  });
  cancelIf(pick);

  if (pick === "compose") {
    const local = setupLocal(opts.projectRoot);
    if (local.mode !== "local") {
      throw new Error("Expected local Directus compose fallback");
    }
    p.log.step(`wrote ${local.composePath}`);
    p.note(local.instructions, "Directus");
    return { kind: "compose", composePath: local.composePath };
  }
  if (pick === "existing") return { kind: "existing" };
  return { kind: "skip" };
}
