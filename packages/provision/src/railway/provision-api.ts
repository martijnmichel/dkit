import { bootstrapDirectus } from "../bootstrap.js";
import { randomPassword, randomSecret } from "../crypto.js";
import {
  waitDirectusAuthReady,
  waitDirectusHealthy,
} from "../healthy.js";
import type {
  ProgressReporter,
  ProvisionDirectusInput,
  ProvisionedDirectus,
} from "../types.js";
import {
  findServiceByName,
  pickProductionEnvironment,
  railwayApi,
  railwayGetProject,
  railwayGetServiceInstance,
  railwayListProjects,
  railwayListServiceDomains,
  railwayMeWorkspaces,
  railwayProjectCreate,
  railwayServiceDomainCreate,
  railwayVariableCollectionUpsert,
} from "./api.js";
import { findDirectusServiceId, RAILWAY_DIRECTUS_TEMPLATE_CODE } from "./config.js";
import {
  nextAvailableRailwayProjectName,
  sanitizeRailwayProjectName,
} from "./projects.js";
import {
  railwayGetTemplate,
  railwayTemplateDeployV2,
  withDirectusBootstrapVars,
} from "./template.js";
import { ensureRailwayAuth } from "./token.js";

export type ProvisionRailwayDirectusApiOpts = {
  /** Prefer explicit token (Cloud / www jobs). Falls back to ensureRailwayAuth. */
  token?: string;
  templateCode?: string;
  interactiveAuth?: boolean;
  projectRoot?: string;
};

/**
 * Provision Directus on Railway via GraphQL only (no Railway CLI).
 * Shared by CLI, www `/create`, and Cloud workers.
 */
export async function provisionRailwayDirectusApi(
  input: ProvisionDirectusInput,
  opts: ProvisionRailwayDirectusApiOpts = {},
): Promise<ProvisionedDirectus> {
  const report = input.onProgress ?? (() => undefined);

  let token = opts.token?.trim() || "";
  if (!token) {
    const auth = await ensureRailwayAuth({
      interactive: opts.interactiveAuth !== false,
      projectRoot: opts.projectRoot ?? input.workdir,
      cwd: input.workdir,
      onProgress: report,
    });
    token = auth.token;
  }

  const client = railwayApi(token);
  const templateCode =
    opts.templateCode?.trim() || RAILWAY_DIRECTUS_TEMPLATE_CODE;
  const adminEmail = input.adminEmail?.trim() || "admin@example.com";
  const adminPassword = input.adminPassword?.trim() || randomPassword(18);
  const adminToken = input.staticToken?.trim() || randomSecret(32);
  const secret = randomSecret(32);

  report({ step: "auth", message: "Resolving Railway workspace…" });
  let workspaces;
  try {
    workspaces = await railwayMeWorkspaces(client);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/not authorized/i.test(msg)) {
      throw new Error(
        "Railway Not Authorized listing workspaces. Reconnect Railway and select a workspace on the consent screen (needs workspace:member + email + profile).",
      );
    }
    throw e instanceof Error ? e : new Error(msg);
  }
  const workspaceId = workspaces[0]?.id;
  if (!workspaceId) {
    throw new Error(
      "No Railway workspace shared with this token. Reconnect and select a workspace on the consent screen.",
    );
  }

  const requestedName = sanitizeRailwayProjectName(
    input.name || "dkit-directus",
  );
  // OAuth tokens cannot use root `projects` — list via workspace
  const existing = await listProjectNames(client, workspaceId);
  const projectName = nextAvailableRailwayProjectName(requestedName, existing);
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
  const created = await railwayProjectCreate(client, {
    name: projectName,
    workspaceId,
  });
  const projectId = created.id;
  const project = await railwayGetProject(client, projectId);
  const environmentId = pickProductionEnvironment(project.environments).id;
  const dashboardUrl = `https://railway.com/project/${projectId}`;
  report({
    step: "project",
    message: "Railway project created — open to watch deploy progress",
    url: dashboardUrl,
  });

  report({
    step: "template",
    message: `Fetching Railway template "${templateCode}"…`,
  });
  const template = await railwayGetTemplate(client, templateCode);
  const serializedConfig = withDirectusBootstrapVars(
    template.serializedConfig,
    {
      adminEmail,
      adminPassword,
      secret,
    },
  );

  report({
    step: "deploy",
    message: `Deploying template "${templateCode}"…`,
  });
  await railwayTemplateDeployV2(client, {
    templateId: template.id,
    serializedConfig,
    workspaceId,
    projectId,
    environmentId,
  });

  report({ step: "domain", message: "Waiting for Directus service…" });
  const serviceId = await waitForDirectusServiceId(
    client,
    projectId,
    report,
  );

  report({
    step: "domain",
    message: "Waiting for Directus service instance…",
  });
  await waitForServiceInstance(client, {
    serviceId,
    environmentId,
    report,
  });

  report({ step: "domain", message: "Creating Directus public domain…" });
  let url = await ensureServiceHttpsDomain(client, {
    projectId,
    environmentId,
    serviceId,
    report,
  });

  await railwayVariableCollectionUpsert(client, {
    projectId,
    environmentId,
    serviceId,
    variables: {
      ADMIN_EMAIL: adminEmail,
      ADMIN_PASSWORD: adminPassword,
      ADMIN_TOKEN: adminToken,
      PUBLIC_URL: url,
      SECRET: secret,
    },
    skipDeploys: true,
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

async function listProjectNames(
  client: ReturnType<typeof railwayApi>,
  workspaceId?: string,
): Promise<Set<string>> {
  const projects = await railwayListProjects(
    client,
    workspaceId ? { workspaceId } : undefined,
  );
  return new Set(
    projects
      .filter((p) => !p.deletedAt)
      .map((p) => (p.name ?? "").trim().toLowerCase())
      .filter(Boolean),
  );
}

async function waitForDirectusServiceId(
  client: ReturnType<typeof railwayApi>,
  projectId: string,
  report: ProgressReporter,
): Promise<string> {
  const deadline = Date.now() + 3 * 60_000;
  while (Date.now() < deadline) {
    const project = await railwayGetProject(client, projectId);
    const id =
      findDirectusServiceId(project.services) ??
      findServiceByName(project.services, "Directus")?.id ??
      null;
    if (id) return id;
    report({
      step: "domain",
      message: "Waiting for Directus service to appear…",
    });
    await sleep(4_000);
  }
  throw new Error("Timed out waiting for Directus service on Railway");
}

async function waitForServiceInstance(
  client: ReturnType<typeof railwayApi>,
  input: {
    serviceId: string;
    environmentId: string;
    report: ProgressReporter;
  },
): Promise<void> {
  const deadline = Date.now() + 3 * 60_000;
  while (Date.now() < deadline) {
    const inst = await railwayGetServiceInstance(client, {
      serviceId: input.serviceId,
      environmentId: input.environmentId,
    });
    if (inst?.id) return;
    input.report({
      step: "domain",
      message: "Waiting for Directus service instance…",
    });
    await sleep(3_000);
  }
  throw new Error(
    "Timed out waiting for Railway service instance (template still provisioning)",
  );
}

async function ensureServiceHttpsDomain(
  client: ReturnType<typeof railwayApi>,
  input: {
    projectId: string;
    environmentId: string;
    serviceId: string;
    report?: ProgressReporter;
  },
): Promise<string> {
  const report = input.report ?? (() => undefined);
  const deadline = Date.now() + 2 * 60_000;

  while (Date.now() < deadline) {
    const inst = await railwayGetServiceInstance(client, {
      serviceId: input.serviceId,
      environmentId: input.environmentId,
    });
    if (inst?.domains[0]) return inst.domains[0];

    const listed = await railwayListServiceDomains(client, {
      projectId: input.projectId,
      environmentId: input.environmentId,
      serviceId: input.serviceId,
    });
    if (listed[0]) return listed[0];

    try {
      return await railwayServiceDomainCreate(client, {
        serviceId: input.serviceId,
        environmentId: input.environmentId,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // Instance still fanning out, or domain already racing in from template
      if (/serviceinstance not found|try again|already exists/i.test(msg)) {
        report({
          step: "domain",
          message: "Waiting for Directus public domain…",
        });
        await sleep(3_000);
        continue;
      }
      throw e instanceof Error ? e : new Error(msg);
    }
  }

  throw new Error("Timed out creating Railway public domain for Directus");
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
