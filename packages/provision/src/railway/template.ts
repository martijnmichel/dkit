import type { RailwayGraphqlClient } from "./client.js";
import {
  patchDirectusTemplateConfig,
  type SerializedTemplateConfig,
} from "./config.js";

export type RailwayTemplate = {
  id: string;
  code?: string | null;
  name?: string | null;
  serializedConfig: SerializedTemplateConfig;
};

export async function railwayGetTemplate(
  client: RailwayGraphqlClient,
  code: string,
): Promise<RailwayTemplate> {
  const data = await client.request<{
    template?: {
      id: string;
      code?: string | null;
      name?: string | null;
      serializedConfig?: SerializedTemplateConfig | string | null;
    } | null;
  }>(
    `query Template($code: String!) {
      template(code: $code) {
        id
        code
        name
        serializedConfig
      }
    }`,
    { code },
  );
  const t = data.template;
  if (!t?.id) {
    throw new Error(`Railway template not found: ${code}`);
  }
  const serializedConfig = parseSerializedConfig(t.serializedConfig);
  return {
    id: t.id,
    code: t.code,
    name: t.name,
    serializedConfig,
  };
}

export async function railwayTemplateDeployV2(
  client: RailwayGraphqlClient,
  input: {
    templateId: string;
    serializedConfig: SerializedTemplateConfig;
    workspaceId: string;
    projectId?: string;
    environmentId?: string;
  },
): Promise<{ projectId: string; workflowId?: string | null }> {
  const data = await client.request<{
    templateDeployV2: {
      projectId: string;
      workflowId?: string | null;
    };
  }>(
    `mutation TemplateDeployV2($input: TemplateDeployV2Input!) {
      templateDeployV2(input: $input) {
        projectId
        workflowId
      }
    }`,
    {
      input: {
        templateId: input.templateId,
        serializedConfig: input.serializedConfig,
        workspaceId: input.workspaceId,
        ...(input.projectId ? { projectId: input.projectId } : {}),
        ...(input.environmentId
          ? { environmentId: input.environmentId }
          : {}),
      },
    },
  );
  const result = data.templateDeployV2;
  if (!result?.projectId) {
    throw new Error("templateDeployV2 returned no projectId");
  }
  return result;
}

/** Patch ADMIN_* / SECRET onto a fetched template config. */
export function withDirectusBootstrapVars(
  config: SerializedTemplateConfig,
  vars: {
    adminEmail: string;
    adminPassword: string;
    secret: string;
  },
): SerializedTemplateConfig {
  return patchDirectusTemplateConfig(config, vars);
}

function parseSerializedConfig(
  raw: SerializedTemplateConfig | string | null | undefined,
): SerializedTemplateConfig {
  if (raw == null) {
    throw new Error("Railway template has no serializedConfig");
  }
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as SerializedTemplateConfig;
    } catch {
      throw new Error("Railway template serializedConfig is invalid JSON");
    }
  }
  return raw;
}
