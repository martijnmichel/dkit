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
  exitCode?: unknown;
  ok?: unknown;
  durationMs?: unknown;
  errorName?: unknown;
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

function asInt(v: unknown, opts?: { min?: number; max?: number }): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  let n = Math.trunc(v);
  if (opts?.min !== undefined && n < opts.min) n = opts.min;
  if (opts?.max !== undefined && n > opts.max) n = opts.max;
  return n;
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
  exitCode?: number;
  ok?: boolean;
  durationMs?: number;
  errorName?: string;
};

export function sanitizeIngestBody(body: IngestBody): SanitizedEvent | null {
  const nameRaw = asShortString(body.name);
  if (!nameRaw) return null;
  const name = nameRaw.slice(0, MAX_NAME);

  const exitCode = asInt(body.exitCode, { min: 0, max: 255 });
  const durationMs = asInt(body.durationMs, { min: 0, max: 86_400_000 });
  let ok = asBool(body.ok);
  if (ok === undefined && exitCode !== undefined) {
    ok = exitCode === 0;
  }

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
    exitCode,
    ok,
    durationMs,
    errorName: asShortString(body.errorName),
  };
}
