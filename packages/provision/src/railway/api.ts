import {
  createRailwayClient,
  type RailwayGraphqlClient,
} from "./client.js";

export type RailwayWorkspace = { id: string; name?: string | null };
export type RailwayProjectSummary = {
  id: string;
  name?: string | null;
  deletedAt?: string | null;
};
export type RailwayServiceSummary = {
  id: string;
  name?: string | null;
};
export type RailwayEnvironmentSummary = {
  id: string;
  name?: string | null;
};

export function railwayApi(token: string): RailwayGraphqlClient {
  return createRailwayClient(token);
}

export async function railwayMeWorkspaces(
  client: RailwayGraphqlClient,
): Promise<RailwayWorkspace[]> {
  const data = await client.request<{
    me?: {
      workspaces?: Array<{ id: string; name?: string | null }>;
    };
  }>(`query { me { workspaces { id name } } }`);
  return data.me?.workspaces ?? [];
}

/**
 * List projects visible to the token.
 * Prefer `workspaceId` — the root `projects` query is Not Authorized for OAuth
 * workspace tokens; `workspace(workspaceId:) { projects }` works.
 */
export async function railwayListProjects(
  client: RailwayGraphqlClient,
  opts?: { workspaceId?: string },
): Promise<RailwayProjectSummary[]> {
  const workspaceId = opts?.workspaceId?.trim();
  if (workspaceId) {
    const data = await client.request<{
      workspace?: {
        projects?: {
          edges?: Array<{
            node?: {
              id: string;
              name?: string | null;
              deletedAt?: string | null;
            };
          }>;
        };
      };
    }>(
      `query WorkspaceProjects($workspaceId: String!) {
        workspace(workspaceId: $workspaceId) {
          projects {
            edges {
              node { id name deletedAt }
            }
          }
        }
      }`,
      { workspaceId },
    );
    return (data.workspace?.projects?.edges ?? [])
      .map((e) => e.node)
      .filter((n): n is NonNullable<typeof n> => Boolean(n?.id));
  }

  try {
    const data = await client.request<{
      projects?: {
        edges?: Array<{
          node?: {
            id: string;
            name?: string | null;
            deletedAt?: string | null;
          };
        }>;
      };
    }>(`query {
      projects {
        edges {
          node { id name deletedAt }
        }
      }
    }`);
    return (data.projects?.edges ?? [])
      .map((e) => e.node)
      .filter((n): n is NonNullable<typeof n> => Boolean(n?.id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/not authorized/i.test(msg)) {
      // OAuth tokens: fall back via me.workspaces → workspace projects
      const workspaces = await railwayMeWorkspaces(client);
      const names: RailwayProjectSummary[] = [];
      for (const ws of workspaces) {
        if (!ws.id) continue;
        names.push(...(await railwayListProjects(client, { workspaceId: ws.id })));
      }
      return names;
    }
    throw e;
  }
}

export async function railwayProjectCreate(
  client: RailwayGraphqlClient,
  input: { name: string; workspaceId?: string },
): Promise<{ id: string; name?: string | null }> {
  const data = await client.request<{
    projectCreate: {
      id: string;
      name?: string | null;
      environments?: {
        edges?: Array<{ node?: { id: string; name?: string | null } }>;
      };
    };
  }>(
    `mutation ProjectCreate($input: ProjectCreateInput!) {
      projectCreate(input: $input) {
        id
        name
        environments { edges { node { id name } } }
      }
    }`,
    {
      input: {
        name: input.name,
        ...(input.workspaceId ? { workspaceId: input.workspaceId } : {}),
      },
    },
  );
  return data.projectCreate;
}

export async function railwayGetProject(
  client: RailwayGraphqlClient,
  projectId: string,
): Promise<{
  id: string;
  name?: string | null;
  environments: RailwayEnvironmentSummary[];
  services: RailwayServiceSummary[];
}> {
  const data = await client.request<{
    project?: {
      id: string;
      name?: string | null;
      environments?: {
        edges?: Array<{ node?: { id: string; name?: string | null } }>;
      };
      services?: {
        edges?: Array<{ node?: { id: string; name?: string | null } }>;
      };
    };
  }>(
    `query Project($id: String!) {
      project(id: $id) {
        id
        name
        environments { edges { node { id name } } }
        services { edges { node { id name } } }
      }
    }`,
    { id: projectId },
  );
  const p = data.project;
  if (!p?.id) throw new Error(`Railway project not found: ${projectId}`);
  return {
    id: p.id,
    name: p.name,
    environments: (p.environments?.edges ?? [])
      .map((e) => e.node)
      .filter((n): n is NonNullable<typeof n> => Boolean(n?.id)),
    services: (p.services?.edges ?? [])
      .map((e) => e.node)
      .filter((n): n is NonNullable<typeof n> => Boolean(n?.id)),
  };
}

export async function railwayServiceCreate(
  client: RailwayGraphqlClient,
  input: { projectId: string; name: string; environmentId?: string },
): Promise<{ id: string; name?: string | null }> {
  const data = await client.request<{
    serviceCreate: { id: string; name?: string | null };
  }>(
    `mutation ServiceCreate($input: ServiceCreateInput!) {
      serviceCreate(input: $input) { id name }
    }`,
    {
      input: {
        projectId: input.projectId,
        name: input.name,
        ...(input.environmentId
          ? { environmentId: input.environmentId }
          : {}),
      },
    },
  );
  return data.serviceCreate;
}

export async function railwayVariableCollectionUpsert(
  client: RailwayGraphqlClient,
  input: {
    projectId: string;
    environmentId: string;
    serviceId: string;
    variables: Record<string, string>;
    skipDeploys?: boolean;
  },
): Promise<void> {
  await client.request(
    `mutation VariableCollectionUpsert($input: VariableCollectionUpsertInput!) {
      variableCollectionUpsert(input: $input)
    }`,
    {
      input: {
        projectId: input.projectId,
        environmentId: input.environmentId,
        serviceId: input.serviceId,
        variables: input.variables,
        skipDeploys: input.skipDeploys ?? true,
      },
    },
  );
}

export type RailwayServiceInstance = {
  id: string;
  serviceId?: string | null;
  environmentId?: string | null;
  domains: string[];
  latestDeploymentStatus?: string | null;
};

/**
 * Per-environment instance. Template/service create fans this out async —
 * may be null or throw `ServiceInstance not found` until ready.
 */
export async function railwayGetServiceInstance(
  client: RailwayGraphqlClient,
  input: { serviceId: string; environmentId: string },
): Promise<RailwayServiceInstance | null> {
  try {
    const data = await client.request<{
      serviceInstance?: {
        id: string;
        serviceId?: string | null;
        environmentId?: string | null;
        domains?: {
          serviceDomains?: Array<{ domain?: string | null }>;
        };
        latestDeployment?: { status?: string | null } | null;
      } | null;
    }>(
      `query ServiceInstance($serviceId: String!, $environmentId: String!) {
        serviceInstance(serviceId: $serviceId, environmentId: $environmentId) {
          id
          serviceId
          environmentId
          domains { serviceDomains { domain } }
          latestDeployment { status }
        }
      }`,
      input,
    );
    const inst = data.serviceInstance;
    if (!inst?.id) return null;
    return {
      id: inst.id,
      serviceId: inst.serviceId,
      environmentId: inst.environmentId,
      domains: (inst.domains?.serviceDomains ?? [])
        .map((d) => d.domain?.trim())
        .filter((d): d is string => Boolean(d))
        .map(normalizeHttps),
      latestDeploymentStatus: inst.latestDeployment?.status ?? null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/serviceinstance not found/i.test(msg)) return null;
    throw e;
  }
}

export async function railwayServiceDomainCreate(
  client: RailwayGraphqlClient,
  input: { serviceId: string; environmentId: string; targetPort?: number },
): Promise<string> {
  const data = await client.request<{
    serviceDomainCreate: { domain?: string | null };
  }>(
    `mutation ServiceDomainCreate($input: ServiceDomainCreateInput!) {
      serviceDomainCreate(input: $input) { domain }
    }`,
    {
      input: {
        serviceId: input.serviceId,
        environmentId: input.environmentId,
        ...(input.targetPort != null ? { targetPort: input.targetPort } : {}),
      },
    },
  );
  const domain = data.serviceDomainCreate?.domain?.trim();
  if (!domain) throw new Error("serviceDomainCreate returned no domain");
  return normalizeHttps(domain);
}

export type RailwayDeploymentSummary = {
  id: string;
  status?: string | null;
  createdAt?: string | null;
};

export async function railwayListDeployments(
  client: RailwayGraphqlClient,
  input: {
    projectId: string;
    serviceId: string;
    environmentId: string;
  },
): Promise<RailwayDeploymentSummary[]> {
  const data = await client.request<{
    deployments?: {
      edges?: Array<{
        node?: {
          id: string;
          status?: string | null;
          createdAt?: string | null;
        };
      }>;
    };
  }>(
    `query Deployments($input: DeploymentListInput!) {
      deployments(input: $input) {
        edges { node { id status createdAt } }
      }
    }`,
    {
      input: {
        projectId: input.projectId,
        serviceId: input.serviceId,
        environmentId: input.environmentId,
      },
    },
  );
  return (data.deployments?.edges ?? [])
    .map((e) => e.node)
    .filter((n): n is NonNullable<typeof n> => Boolean(n?.id));
}

/** Poll until latest deployment is SUCCESS (or FAILED/CRASHED). */
export async function railwayWaitDeploymentSuccess(
  client: RailwayGraphqlClient,
  input: {
    projectId: string;
    serviceId: string;
    environmentId: string;
    /** Prefer this deployment id when known (from /up). */
    deploymentId?: string;
    timeoutMs?: number;
    onProgress?: (status: string | null) => void;
  },
): Promise<RailwayDeploymentSummary> {
  const timeoutMs = input.timeoutMs ?? 10 * 60_000;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const list = await railwayListDeployments(client, input);
    const current =
      (input.deploymentId
        ? list.find((d) => d.id === input.deploymentId)
        : undefined) ?? list[0];
    const status = (current?.status ?? "").toUpperCase();
    input.onProgress?.(status || null);
    if (status === "SUCCESS") return current!;
    if (status === "FAILED" || status === "CRASHED" || status === "REMOVED") {
      throw new Error(`Railway deployment ${status}`);
    }
    await new Promise((r) => setTimeout(r, 4_000));
  }
  throw new Error("Timed out waiting for Railway deployment");
}

export async function railwayListServiceDomains(
  client: RailwayGraphqlClient,
  input: {
    projectId: string;
    environmentId: string;
    serviceId: string;
  },
): Promise<string[]> {
  const data = await client.request<{
    domains?: {
      serviceDomains?: Array<{ domain?: string | null }>;
    };
  }>(
    `query Domains($projectId: String!, $environmentId: String!, $serviceId: String!) {
      domains(
        projectId: $projectId
        environmentId: $environmentId
        serviceId: $serviceId
      ) {
        serviceDomains { domain }
      }
    }`,
    input,
  );
  return (data.domains?.serviceDomains ?? [])
    .map((d) => d.domain?.trim())
    .filter((d): d is string => Boolean(d))
    .map(normalizeHttps);
}

export function pickProductionEnvironment(
  environments: RailwayEnvironmentSummary[],
): RailwayEnvironmentSummary {
  const byName =
    environments.find((e) =>
      (e.name ?? "").toLowerCase().includes("production"),
    ) ??
    environments.find((e) => (e.name ?? "").toLowerCase() === "prod") ??
    environments[0];
  if (!byName?.id) {
    throw new Error("Railway project has no environments");
  }
  return byName;
}

export function findServiceByName(
  services: RailwayServiceSummary[],
  name: string,
): RailwayServiceSummary | undefined {
  const want = name.toLowerCase();
  return (
    services.find((s) => (s.name ?? "").toLowerCase() === want) ??
    services.find((s) => (s.name ?? "").toLowerCase().includes(want))
  );
}

function normalizeHttps(domain: string): string {
  const d = domain.trim().replace(/\/$/, "");
  if (/^https?:\/\//i.test(d)) return d;
  return `https://${d}`;
}
