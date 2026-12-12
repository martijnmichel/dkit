import fs from "node:fs";
import { bootstrapDirectus } from "../bootstrap.js";
import { randomPassword, randomSecret } from "../crypto.js";
import {
  waitDirectusAuthReady,
  waitDirectusHealthy,
} from "../healthy.js";
import type {
  DirectusHost,
  ProgressReporter,
  ProvisionDirectusInput,
  ProvisionedDirectus,
} from "../types.js";
import { RAILWAY_DIRECTUS_TEMPLATE_CODE } from "./config.js";
import {
  runRailway,
  runRailwayJson,
} from "./cli.js";
import {
  listRailwayProjectNames,
  nextAvailableRailwayProjectName,
  sanitizeRailwayProjectName,
} from "./projects.js";
import { ensureRailwayCliAuth } from "./cli-auth.js";

export type RailwayDirectusHostOpts = {
  templateCode?: string;
  /** Run `railway login` when not signed in (default true). */
  interactiveAuth?: boolean;
  browserlessAuth?: boolean;
};

export function createRailwayDirectusHost(
  opts: RailwayDirectusHostOpts = {},
): DirectusHost {
  return {
    id: "railway",
    async provision(input) {
      return provisionRailwayDirectus(input, opts);
    },
  };
}

async function provisionRailwayDirectus(
  input: ProvisionDirectusInput,
  opts: RailwayDirectusHostOpts,
): Promise<ProvisionedDirectus> {
  const report = input.onProgress ?? (() => undefined);
  const workdir = input.workdir;
  if (!workdir) {
    throw new Error("Railway provision requires workdir");
  }
  fs.mkdirSync(workdir, { recursive: true });

  const { bin } = await ensureRailwayCliAuth({
    interactive: opts.interactiveAuth !== false,
    browserless: opts.browserlessAuth,
    onProgress: report,
    cwd: workdir,
  });

  const templateCode =
    opts.templateCode?.trim() || RAILWAY_DIRECTUS_TEMPLATE_CODE;
  const adminEmail = input.adminEmail?.trim() || "admin@example.com";
  const adminPassword = input.adminPassword?.trim() || randomPassword(18);
  const adminToken = input.staticToken?.trim() || randomSecret(32);
  const requestedName = sanitizeRailwayProjectName(
    input.name || "dkit-directus",
  );

  report({ step: "auth", message: "Resolving Railway workspace…" });
  const whoami = await runRailwayJson<{
    workspaces?: Array<{ id: string; name?: string }>;
  }>({
    bin,
    args: ["whoami", "--json"],
    cwd: workdir,
  });
  const workspaceId = whoami.workspaces?.[0]?.id;
  if (!workspaceId) {
    throw new Error(
      "No Railway workspace found for this account. Create one at railway.com",
    );
  }

  const taken = await listRailwayProjectNames({ bin, cwd: workdir });
  const projectName = nextAvailableRailwayProjectName(requestedName, taken);
  if (projectName !== requestedName) {
    report({
      step: "project",
      message: `"${requestedName}" exists — creating "${projectName}"`,
    });
  }

  report({
    step: "project",
    message: `Creating Railway project "${projectName}"`,
  });
  const created = await runRailwayJson<{ id: string; name?: string }>({
    bin,
    args: [
      "init",
      "--name",
      projectName,
      "--workspace",
      workspaceId,
      "--json",
    ],
    cwd: workdir,
  });
  const projectId = created.id;
  if (!projectId) {
    throw new Error("railway init did not return a project id");
  }

  const dashboardUrl = `https://railway.com/project/${projectId}`;
  report({
    step: "project",
    message: "Railway project created — open to watch deploy progress",
    url: dashboardUrl,
  });

  report({
    step: "deploy",
    message: `Deploying template "${templateCode}"…`,
  });
  // Best-effort on template deploy; we always pin ADMIN_* on the service next
  // so the boot that seeds the admin has them (blank template otherwise shows /admin/setup).
  await runRailway({
    bin,
    args: [
      "deploy",
      "--template",
      templateCode,
      "--variable",
      `Directus.ADMIN_EMAIL=${adminEmail}`,
      "--variable",
      `Directus.ADMIN_PASSWORD=${adminPassword}`,
      "--variable",
      `Directus.ADMIN_TOKEN=${adminToken}`,
    ],
    cwd: workdir,
  });

  report({ step: "domain", message: "Waiting for Directus service…" });
  const { serviceId, environmentId } = await waitForDirectusService(
    bin,
    workdir,
    report,
  );

  // Pin ADMIN_* onto the in-flight deploy (no second deploy). Docker picks up
  // env at container start — set these before the first boot finishes.
  report({
    step: "deploy",
    message: "Setting Directus ADMIN_* on the service (no redeploy)…",
  });
  await setDirectusServiceVars({
    bin,
    cwd: workdir,
    skipDeploys: true,
    vars: {
      ADMIN_EMAIL: adminEmail,
      ADMIN_PASSWORD: adminPassword,
      ADMIN_TOKEN: adminToken,
    },
  });

  report({ step: "deploy", message: "Waiting for Directus deployment…" });
  await waitDirectusDeploymentSuccess(bin, workdir, report);

  report({ step: "domain", message: "Creating Directus public domain…" });
  const url = await ensureDirectusDomain(bin, workdir, report);

  // PUBLIC_URL without kicking another deploy; template often already wires
  // RAILWAY_PUBLIC_DOMAIN. Bootstrap still works if this races.
  await setDirectusServiceVars({
    bin,
    cwd: workdir,
    skipDeploys: true,
    vars: { PUBLIC_URL: url },
  });

  report({ step: "healthy", message: `Waiting for Directus at ${url}` });
  await waitDirectusHealthy({ url, timeoutMs: 10 * 60_000 });
  await waitDirectusAuthReady({
    url,
    adminEmail,
    timeoutMs: 5 * 60_000,
  });

  report({ step: "bootstrap", message: "Creating Directus static admin token" });
  const creds = await bootstrapDirectus({
    url,
    adminEmail,
    adminPassword,
    staticToken: adminToken,
    timeoutMs: 5 * 60_000,
  });

  report({ step: "done", message: "Directus ready on Railway" });

  return {
    ...creds,
    host: "railway",
    projectId,
    environmentId,
    serviceId,
    dashboardUrl,
  };
}

/**
 * Pin env vars on the Directus service.
 * Prefer `skipDeploys: true` during first provision so template deploy
 * remains the only deployment (container reads env at start).
 */
async function setDirectusServiceVars(opts: {
  bin: string;
  cwd: string;
  vars: Record<string, string>;
  skipDeploys?: boolean;
}): Promise<void> {
  const pairs = Object.entries(opts.vars).map(
    ([key, value]) => `${key}=${value}`,
  );
  const args = ["variable", "set", ...pairs, "--service", "Directus"];
  if (opts.skipDeploys !== false) {
    args.push("--skip-deploys");
  }
  await runRailway({
    bin: opts.bin,
    args,
    cwd: opts.cwd,
  });
}

async function waitForDirectusService(
  bin: string,
  cwd: string,
  report: ProgressReporter,
): Promise<{ serviceId: string; environmentId: string }> {
  const deadline = Date.now() + 3 * 60_000;
  while (Date.now() < deadline) {
    try {
      const status = await runRailwayJson<{
        id?: string;
        environments?: {
          edges?: Array<{ node?: { id?: string } }>;
        };
        services?: {
          edges?: Array<{ node?: { id?: string; name?: string } }>;
        };
      }>({
        bin,
        args: ["status", "--json"],
        cwd,
      });
      const environmentId =
        status.environments?.edges?.[0]?.node?.id ?? "";
      const services = (status.services?.edges ?? [])
        .map((e) => e.node)
        .filter(Boolean) as Array<{ id: string; name?: string }>;
      const directus =
        services.find((s) =>
          (s.name ?? "").toLowerCase().includes("directus"),
        ) ?? services[0];
      if (directus?.id && environmentId) {
        return { serviceId: directus.id, environmentId };
      }
    } catch {
      /* still provisioning */
    }
    report({
      step: "domain",
      message: "Waiting for Directus service to appear…",
    });
    await sleep(4_000);
  }
  throw new Error("Timed out waiting for Directus service on Railway");
}

async function waitDirectusDeploymentSuccess(
  bin: string,
  cwd: string,
  report: ProgressReporter,
): Promise<void> {
  const deadline = Date.now() + 10 * 60_000;
  while (Date.now() < deadline) {
    try {
      const { stdout, stderr } = await runRailway({
        bin,
        args: [
          "deployment",
          "list",
          "--service",
          "Directus",
          "--limit",
          "5",
          "--json",
        ],
        cwd,
      });
      const status = latestDeploymentStatus(stdout || stderr);
      if (status === "SUCCESS") return;
      if (status === "FAILED" || status === "CRASHED") {
        throw new Error(`Directus deployment ${status} on Railway`);
      }
      report({
        step: "deploy",
        message: status
          ? `Directus deployment ${status}…`
          : "Waiting for Directus deployment…",
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/deployment FAILED|deployment CRASHED/i.test(msg)) throw e;
      report({
        step: "deploy",
        message: "Waiting for Directus deployment…",
      });
    }
    await sleep(5_000);
  }
  // Don't hard-fail — health/auth waits still apply
  report({
    step: "deploy",
    message: "Deployment status unclear — continuing with health checks…",
  });
}

function latestDeploymentStatus(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    const data = JSON.parse(trimmed) as unknown;
    const rows = Array.isArray(data)
      ? data
      : Array.isArray((data as { deployments?: unknown }).deployments)
        ? (data as { deployments: unknown[] }).deployments
        : Array.isArray((data as { edges?: unknown }).edges)
          ? (data as { edges: Array<{ node?: unknown }> }).edges.map(
              (e) => e.node,
            )
          : null;
    if (!rows?.length) return null;
    const first = rows[0] as { status?: string; node?: { status?: string } };
    return (first.status || first.node?.status || null)?.toUpperCase() ?? null;
  } catch {
    if (/SUCCESS/i.test(trimmed)) return "SUCCESS";
    if (/FAILED/i.test(trimmed)) return "FAILED";
    if (/BUILDING|DEPLOYING|INITIALIZING|WAITING/i.test(trimmed)) {
      return "DEPLOYING";
    }
    return null;
  }
}

async function ensureDirectusDomain(
  bin: string,
  cwd: string,
  report: ProgressReporter,
): Promise<string> {
  // Prefer listing an existing domain
  for (let i = 0; i < 30; i++) {
    const existing = await tryListDomain(bin, cwd);
    if (existing) return existing;

    try {
      await runRailway({
        bin,
        args: ["domain", "--service", "Directus"],
        cwd,
      });
    } catch {
      /* may already exist / still deploying */
    }

    const after = await tryListDomain(bin, cwd);
    if (after) return after;

    report({
      step: "domain",
      message: "Waiting for Directus domain…",
    });
    await sleep(4_000);
  }
  throw new Error(
    "Could not resolve a public URL for Directus. Check the Railway dashboard.",
  );
}

async function tryListDomain(
  bin: string,
  cwd: string,
): Promise<string | null> {
  try {
    const listed = await runRailway({
      bin,
      args: ["domain", "list", "--service", "Directus", "--json"],
      cwd,
    });
    const parsed = tryParseDomains(listed.stdout || listed.stderr);
    if (parsed) return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

function tryParseDomains(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    const data = JSON.parse(trimmed) as unknown;
    const domain = pickDomain(data);
    if (domain) return normalizeUrl(domain);
  } catch {
    /* fall through */
  }
  // Plain domain line
  const line = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => /\.up\.railway\.app$/i.test(l) || /^https?:\/\//i.test(l));
  return line ? normalizeUrl(line) : null;
}

function pickDomain(data: unknown): string | null {
  if (!data) return null;
  if (typeof data === "string") return data;
  if (Array.isArray(data)) {
    for (const item of data) {
      const d = pickDomain(item);
      if (d) return d;
    }
    return null;
  }
  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.domain === "string") return obj.domain;
    if (typeof obj.url === "string") return obj.url;
    for (const key of ["domains", "serviceDomains", "customDomains", "edges"]) {
      if (key in obj) {
        const d = pickDomain(obj[key]);
        if (d) return d;
      }
    }
    if (obj.node) return pickDomain(obj.node);
  }
  return null;
}

function normalizeUrl(domain: string): string {
  const d = domain.trim().replace(/\/$/, "");
  if (/^https?:\/\//i.test(d)) return d;
  return `https://${d}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
