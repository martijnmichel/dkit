const MAX_STR = 64;
const MAX_NAME = 50;

export type IngestBody = {
  name?: unknown;
  command?: unknown;
  version?: unknown;
  id?: unknown;
  framework?: unknown;
  os?: unknown;
  arch?: unknown;
  isCi?: unknown;
  schemaOnly?: unknown;
  uiOnly?: unknown;
  seed?: unknown;
  dryRun?: unknown;
  yes?: unknown;
};

function asShortString(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  if (!t) return undefined;
  return t.slice(0, MAX_STR);
}

function asBool(v: unknown): boolean | undefined {
  if (typeof v === "boolean") return v;
  return undefined;
}

export type SanitizedEvent = {
  name: string;
  command?: string;
  version?: string;
  moduleId?: string;
  framework?: string;
  os?: string;
  arch?: string;
  isCi?: boolean;
  schemaOnly?: boolean;
  uiOnly?: boolean;
  seed?: boolean;
  dryRun?: boolean;
  yes?: boolean;
};

export function sanitizeIngestBody(body: IngestBody): SanitizedEvent | null {
  const nameRaw = asShortString(body.name);
  if (!nameRaw) return null;
  const name = nameRaw.slice(0, MAX_NAME);

  return {
    name,
    command: asShortString(body.command),
    version: asShortString(body.version),
    moduleId: asShortString(body.id),
    framework: asShortString(body.framework),
    os: asShortString(body.os),
    arch: asShortString(body.arch),
    isCi: asBool(body.isCi),
    schemaOnly: asBool(body.schemaOnly),
    uiOnly: asBool(body.uiOnly),
    seed: asBool(body.seed),
    dryRun: asBool(body.dryRun),
    yes: asBool(body.yes),
  };
}
