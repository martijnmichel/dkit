import { getDirectusCredsFromEnv } from "./env-creds.js";
import {
  findServiceByName,
  pickProductionEnvironment,
  railwayApi,
  railwayGetProject,
  railwayGetServiceInstance,
  railwayListServiceDomains,
  railwayMeWorkspaces,
  railwayProjectCreate,
  railwayServiceCreate,
  railwayServiceDomainCreate,
  railwayVariableCollectionUpsert,
  railwayWaitDeploymentSuccess,
} from "./api.js";
import { sanitizeRailwayProjectName } from "./projects.js";
import { ensureRailwayAuth } from "./token.js";
import { uploadRailwaySource } from "./upload.js";
import type { ProgressReporter } from "../types.js";

export type RailwayHostServices = {
  directus?: string;
  web?: string;
};

export type RailwayHostMeta = {
  provider: "railway";
  projectId: string;
  environmentId: string;
  services: RailwayHostServices;
  dashboardUrl?: string;
};

export type DeployRailwayFrontOpts = {
  projectRoot: string;
  /** Existing host from dkit.json; created/updated when missing. */
  host?: Partial<RailwayHostMeta> | null;
  /** Suggested Railway project name when creating. */
  projectName?: string;
  /** Web service name (default "web"). */
  serviceName?: string;
  /** Sync DIRECTUS_* from .env.local onto the web service. */
  syncDirectusEnv?: boolean;
  interactiveAuth?: boolean;
  /** Explicit API token (www jobs / Cloud). Else resolveRailwayToken. */
  token?: string;
  onProgress?: ProgressReporter;
};

export type DeployRailwayFrontResult = {
  host: RailwayHostMeta;
  url: string;
  deploymentId?: string;
  logsUrl?: string;
};

/**
 * Deploy the local Next (frontend) app to a Railway **web** service.
 * Uses GraphQL for project/service/domain/vars + HTTP `/up` for the source tarball.
 */
export async function deployRailwayFront(
  opts: DeployRailwayFrontOpts,
): Promise<DeployRailwayFrontResult> {
  const report = opts.onProgress ?? (() => undefined);
  const serviceName = opts.serviceName?.trim() || "web";

  const token =
    opts.token?.trim() ||
    (
      await ensureRailwayAuth({
        interactive: opts.interactiveAuth !== false,
        projectRoot: opts.projectRoot,
        cwd: opts.projectRoot,
        onProgress: report,
      })
    ).token;
  const client = railwayApi(token);

  let projectId = opts.host?.projectId?.trim() || "";
  let environmentId = opts.host?.environmentId?.trim() || "";
  let webServiceId = opts.host?.services?.web?.trim() || "";

  if (!projectId) {
    report({ step: "project", message: "Creating Railway project…" });
    const workspaces = await railwayMeWorkspaces(client);
    const workspaceId = workspaces[0]?.id;
    const name = sanitizeRailwayProjectName(
      opts.projectName || pathBasename(opts.projectRoot),
    );
    const created = await railwayProjectCreate(client, {
      name,
      workspaceId,
    });
    projectId = created.id;
    const project = await railwayGetProject(client, projectId);
    environmentId = pickProductionEnvironment(project.environments).id;
    report({
      step: "project",
      message: `Railway project ready`,
      url: `https://railway.com/project/${projectId}`,
    });
  } else {
    const project = await railwayGetProject(client, projectId);
    if (!environmentId) {
      environmentId = pickProductionEnvironment(project.environments).id;
    }
    if (!webServiceId) {
      const existing = findServiceByName(project.services, serviceName);
      if (existing) webServiceId = existing.id;
    }
  }

  if (!webServiceId) {
    report({
      step: "deploy",
      message: `Creating Railway service "${serviceName}"…`,
    });
    const svc = await railwayServiceCreate(client, {
      projectId,
      name: serviceName,
      environmentId,
    });
    webServiceId = svc.id;
  }

  if (opts.syncDirectusEnv !== false) {
    const creds = getDirectusCredsFromEnv(opts.projectRoot);
    if (creds.DIRECTUS_URL || creds.DIRECTUS_TOKEN) {
      report({
        step: "deploy",
        message: "Syncing DIRECTUS_* env onto web service…",
      });
      const variables: Record<string, string> = {};
      if (creds.DIRECTUS_URL) {
        variables.DIRECTUS_URL = creds.DIRECTUS_URL;
        variables.NEXT_PUBLIC_DIRECTUS_URL = creds.DIRECTUS_URL;
      }
      if (creds.DIRECTUS_TOKEN) {
        variables.DIRECTUS_TOKEN = creds.DIRECTUS_TOKEN;
      }
      await railwayVariableCollectionUpsert(client, {
        projectId,
        environmentId,
        serviceId: webServiceId,
        variables,
        skipDeploys: true,
      });
    }
  }

  report({ step: "deploy", message: "Uploading frontend source to Railway…" });
  const uploaded = await uploadRailwaySource({
    token,
    projectId,
    environmentId,
    serviceId: webServiceId,
    cwd: opts.projectRoot,
  });
  if (uploaded.serviceId) webServiceId = uploaded.serviceId;

  report({ step: "deploy", message: "Waiting for web service instance…" });
  await waitWebServiceInstance(client, {
    serviceId: webServiceId,
    environmentId,
    report,
  });

  report({ step: "deploy", message: "Waiting for web build & deploy…" });
  await railwayWaitDeploymentSuccess(client, {
    projectId,
    serviceId: webServiceId,
    environmentId,
    deploymentId: uploaded.deploymentId,
    onProgress: (status) => {
      report({
        step: "deploy",
        message: status
          ? `Web deployment ${status}…`
          : "Waiting for web build & deploy…",
      });
    },
  });

  report({ step: "domain", message: "Ensuring public domain…" });
  const url = await ensureWebDomain(client, {
    projectId,
    environmentId,
    serviceId: webServiceId,
  });

  const host: RailwayHostMeta = {
    provider: "railway",
    projectId,
    environmentId,
    services: {
      ...(opts.host?.services ?? {}),
      web: webServiceId,
    },
    dashboardUrl: `https://railway.com/project/${projectId}`,
  };

  report({ step: "done", message: `Frontend deployed at ${url}` });

  return {
    host,
    url,
    deploymentId: uploaded.deploymentId,
    logsUrl: uploaded.logsUrl,
  };
}

async function waitWebServiceInstance(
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
      step: "deploy",
      message: "Waiting for web service instance…",
    });
    await new Promise((r) => setTimeout(r, 3_000));
  }
  throw new Error("Timed out waiting for web service instance on Railway");
}

async function ensureWebDomain(
  client: ReturnType<typeof railwayApi>,
  ids: {
    projectId: string;
    environmentId: string;
    serviceId: string;
  },
): Promise<string> {
  const deadline = Date.now() + 2 * 60_000;
  while (Date.now() < deadline) {
    const inst = await railwayGetServiceInstance(client, {
      serviceId: ids.serviceId,
      environmentId: ids.environmentId,
    });
    if (inst?.domains[0]) return inst.domains[0];

    const existing = await railwayListServiceDomains(client, ids);
    if (existing[0]) return existing[0];

    try {
      return await railwayServiceDomainCreate(client, {
        serviceId: ids.serviceId,
        environmentId: ids.environmentId,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/serviceinstance not found|try again|already exists/i.test(msg)) {
        await new Promise((r) => setTimeout(r, 3_000));
        continue;
      }
      const again = await railwayListServiceDomains(client, ids);
      if (again[0]) return again[0];
      throw e instanceof Error ? e : new Error(msg);
    }
  }
  throw new Error(
    "Could not create or find a public domain for the web service",
  );
}

function pathBasename(p: string): string {
  const parts = p.replace(/[/\\]+$/, "").split(/[/\\]/);
  return parts[parts.length - 1] || "dkit-app";
}
