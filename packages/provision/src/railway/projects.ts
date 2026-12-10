import { runRailwayJson } from "./cli.js";

export type RailwayListProject = {
  id?: string;
  name?: string | null;
  deletedAt?: string | null;
};

/**
 * Active (non-deleted) Railway project names for this account.
 */
export async function listRailwayProjectNames(opts: {
  bin: string;
  cwd: string;
}): Promise<Set<string>> {
  const rows = await runRailwayJson<RailwayListProject[]>({
    bin: opts.bin,
    args: ["list", "--json"],
    cwd: opts.cwd,
  });
  const names = new Set<string>();
  if (!Array.isArray(rows)) return names;
  for (const row of rows) {
    if (row?.deletedAt) continue;
    const name = row?.name?.trim();
    if (name) names.add(name.toLowerCase());
  }
  return names;
}

/**
 * If `desired` is free, return it. Otherwise `desired-1`, `desired-2`, …
 */
export function nextAvailableRailwayProjectName(
  desired: string,
  taken: Set<string> | Iterable<string>,
  opts: { maxAttempts?: number } = {},
): string {
  const base = sanitizeRailwayProjectName(desired);
  const existing =
    taken instanceof Set
      ? taken
      : new Set([...taken].map((n) => n.toLowerCase()));
  if (!existing.has(base.toLowerCase())) return base;

  const max = opts.maxAttempts ?? 50;
  for (let i = 1; i <= max; i++) {
    const candidate = `${base}-${i}`;
    if (!existing.has(candidate.toLowerCase())) return candidate;
  }
  throw new Error(
    `No free Railway project name near "${base}" (tried up to -${max})`,
  );
}

export function sanitizeRailwayProjectName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "dkit-directus"
  );
}

export function railwayProjectNameTaken(
  name: string,
  taken: Set<string> | Iterable<string>,
): boolean {
  const existing =
    taken instanceof Set
      ? taken
      : new Set([...taken].map((n) => n.toLowerCase()));
  return existing.has(sanitizeRailwayProjectName(name).toLowerCase());
}
