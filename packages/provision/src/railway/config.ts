/** Official blank Directus template on Railway. */
export const RAILWAY_DIRECTUS_TEMPLATE_CODE = "directus-official";

type VarEntry = { value?: string; [key: string]: unknown };

type ServiceConfig = {
  name?: string;
  serviceName?: string;
  variables?: Record<string, VarEntry | string>;
  [key: string]: unknown;
};

export type SerializedTemplateConfig = {
  services?: Record<string, ServiceConfig>;
  [key: string]: unknown;
};

export type DirectusBootstrapVars = {
  adminEmail: string;
  adminPassword: string;
  secret: string;
};

/**
 * Patch ADMIN_EMAIL / ADMIN_PASSWORD / SECRET onto the Directus service
 * inside a Railway template `serializedConfig`.
 */
export function patchDirectusTemplateConfig(
  config: SerializedTemplateConfig,
  vars: DirectusBootstrapVars,
): SerializedTemplateConfig {
  const services = config.services;
  if (!services || typeof services !== "object") {
    throw new Error(
      "Railway Directus template has no services in serializedConfig",
    );
  }

  const entries = Object.entries(services);
  const directusKey =
    entries.find(([, svc]) => isDirectusService(svc))?.[0] ??
    entries.find(([, svc]) => hasAdminEmailVar(svc))?.[0];

  if (!directusKey) {
    throw new Error(
      "Could not find a Directus service in the Railway template config",
    );
  }

  const service = { ...services[directusKey] };
  const variables: Record<string, VarEntry | string> = {
    ...(service.variables ?? {}),
  };

  setVar(variables, "ADMIN_EMAIL", vars.adminEmail);
  setVar(variables, "ADMIN_PASSWORD", vars.adminPassword);
  setVar(variables, "SECRET", vars.secret);

  return {
    ...config,
    services: {
      ...services,
      [directusKey]: {
        ...service,
        variables,
      },
    },
  };
}

export function findDirectusServiceId(
  services: Array<{ id: string; name?: string | null }>,
): string | null {
  const byName = services.find((s) =>
    (s.name ?? "").toLowerCase().includes("directus"),
  );
  return byName?.id ?? services[0]?.id ?? null;
}

function isDirectusService(svc: ServiceConfig | undefined): boolean {
  if (!svc) return false;
  const name = `${svc.name ?? ""} ${svc.serviceName ?? ""}`.toLowerCase();
  return name.includes("directus");
}

function hasAdminEmailVar(svc: ServiceConfig | undefined): boolean {
  if (!svc?.variables) return false;
  return Object.keys(svc.variables).some(
    (k) => k.toUpperCase() === "ADMIN_EMAIL",
  );
}

function setVar(
  variables: Record<string, VarEntry | string>,
  key: string,
  value: string,
): void {
  const existing = variables[key];
  if (existing && typeof existing === "object") {
    variables[key] = { ...existing, value };
    return;
  }
  variables[key] = { value };
}
