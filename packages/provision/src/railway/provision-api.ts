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
  const workspaces = await railwayMeWorkspaces(client);
  const workspaceId = workspaces[0]?.id;
  if (!workspaceId) {
    throw new Error(
      "No Railway workspace found for this account. Create one at railway.com",
    );
  }

  const requestedName = sanitizeRailwayProjectName(
    input.name || "dkit-directus",
  );
  const existing = await listProjectNames(client);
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

  report({ step: "domain", message: "Creating Directus public domain…" });
  let url = await ensureServiceHttpsDomain(client, {
    projectId,
    environmentId,
    serviceId,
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
): Promise<Set<string>> {
  const projects = await railwayListProjects(client);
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

async function ensureServiceHttpsDomain(
  client: ReturnType<typeof railwayApi>,
  input: {
    projectId: string;
    environmentId: string;
    serviceId: string;
  },
): Promise<string> {
  const existing = await railwayListServiceDomains(client, input);
  if (existing[0]) return existing[0];
  return railwayServiceDomainCreate(client, {
    serviceId: input.serviceId,
    environmentId: input.environmentId,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
