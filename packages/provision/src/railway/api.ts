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

export async function railwayListProjects(
  client: RailwayGraphqlClient,
): Promise<RailwayProjectSummary[]> {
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
