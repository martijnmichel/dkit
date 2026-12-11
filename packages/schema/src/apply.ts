import type { DkitDirectusClient } from "./client.js";
import { detectDirectusVersion } from "./version.js";
import { stripDeleteOperations, summarizeDiff } from "./strip-deletes.js";
import { applyRestSchema, isRestSchema, type RestSchema } from "./apply-rest.js";
import { http } from "./http.js";
import {
  isCustomPermissionRulesRestricted,
  permissionHasCustomRules,
  toCoreFlatPermission,
  toError,
} from "./errors.js";
import type {
  ApplyOptions,
  ApplyResult,
  FlowsBundle,
  PolicyBundle,
  SchemaSnapshot,
  SeedBundle,
} from "./types.js";
import {
  accessUsesServerRole,
  DKIT_SERVER_ROLE_SENTINEL,
  ensureDkitServerIdentity,
} from "./server-access.js";

export type ModulePayload = {
  snapshot?: SchemaSnapshot | RestSchema;
  access?: PolicyBundle;
  flows?: FlowsBundle;
  seed?: SeedBundle;
  collections?: string[];
};

export async function applyModule(
  client: DkitDirectusClient,
  url: string,
  payload: ModulePayload,
  options: ApplyOptions = {},
): Promise<ApplyResult> {
  const log = options.onLog ?? (() => undefined);
  const warnings: string[] = [];
  const dryRunPlan: string[] = [];
  const result: ApplyResult = {
    schemaApplied: false,
    policiesApplied: false,
    flowsApplied: false,
    seedApplied: false,
    warnings,
    dryRunPlan,
  };

  const versionInfo = await detectDirectusVersion(client, url);
  if (!versionInfo.supported) {
    throw new Error(
      `Directus ${versionInfo.version} is not supported. dkit requires Directus 11+.`,
    );
  }

  if (!versionInfo.supportsMergeMode) {
    const msg = `Directus ${versionInfo.version} lacks schema diff mode=merge (needs 12.2+). Using safer strip-deletes fallback.`;
    warnings.push(msg);
    log(`⚠ ${msg}`);
    if (!options.dryRun && !options.confirmReducedSafety) {
      throw new Error(
        `${msg} Re-run with --yes to continue on this version.`,
      );
    }
  } else {
    log(`✓ Directus ${versionInfo.version} (merge-mode schema apply)`);
  }

  if (payload.snapshot) {
    if (isRestSchema(payload.snapshot)) {
      const lines = await applyRestSchema(client, payload.snapshot, {
        dryRun: options.dryRun,
        onLog: log,
      });
      dryRunPlan.push(...lines);
      result.schemaApplied = !options.dryRun && lines.length > 0;
    } else {
      const plan = await planAndApplySchema(
        client,
        payload.snapshot,
        versionInfo.supportsMergeMode,
        options,
        log,
      );
      dryRunPlan.push(...plan.lines);
      result.schemaApplied = plan.applied;
    }
  }

  if (payload.access) {
    const plan = await applyAccess(client, payload.access, options, log);
    dryRunPlan.push(...plan.lines);
    result.policiesApplied = plan.applied;
    if (plan.serverToken) result.serverToken = plan.serverToken;
  }

  if (payload.flows?.flows?.length) {
    const plan = await applyFlows(client, payload.flows, options, log);
    dryRunPlan.push(...plan.lines);
    result.flowsApplied = plan.applied;
  }

  if (
    options.seed &&
    payload.seed &&
    ((payload.seed.files?.length ?? 0) > 0 ||
      Object.keys(payload.seed.items ?? {}).length > 0)
  ) {
    const plan = await applySeed(
      client,
      url,
      payload.seed,
      options,
      log,
      singletonCollectionsFromSnapshot(payload.snapshot),
    );
    dryRunPlan.push(...plan.lines);
    result.seedApplied = plan.applied;
  }

  return result;
}

/** Physical collection names marked `meta.singleton` in a REST snapshot. */
function singletonCollectionsFromSnapshot(
  snapshot: SchemaSnapshot | RestSchema | undefined,
): Set<string> {
  if (!snapshot || !isRestSchema(snapshot)) return new Set();
  const out = new Set<string>();
  for (const col of snapshot.collections) {
    if (col.meta?.singleton === true) out.add(col.collection);
  }
  return out;
}

async function planAndApplySchema(
  client: DkitDirectusClient,
  snapshot: SchemaSnapshot,
  supportsMerge: boolean,
  options: ApplyOptions,
  log: (m: string) => void,
): Promise<{ applied: boolean; lines: string[] }> {
  const lines: string[] = [];
  log("→ Diffing schema…");

  const diffBody = await http(client, {
    path: "/schema/diff",
    method: "POST",
    params: supportsMerge
      ? { mode: "merge", force: options.forceSchema ? true : undefined }
      : { force: true },
    body: snapshot,
  });

  let diffPayload =
    (diffBody as { data?: unknown })?.data ?? diffBody;

  if (!supportsMerge) {
    diffPayload = stripDeleteOperations(diffPayload as never);
  }

  const summary = summarizeDiff(diffPayload as never);
  if (
    summary.length === 0 ||
    (summary.length === 1 && summary[0] === "No schema diff")
  ) {
    lines.push("schema: no changes");
    log("✓ Schema already up to date");
    return { applied: false, lines };
  }

  lines.push(...summary.map((s) => `schema: ${s}`));
  if (options.dryRun) return { applied: false, lines };

  log("→ Applying schema…");
  await http(client, {
    path: "/schema/apply",
    method: "POST",
    params: options.forceSchema ? { force: true } : {},
    body: diffPayload,
  });
  log("✓ Schema applied");
  return { applied: true, lines };
}

async function applyAccess(
  client: DkitDirectusClient,
  access: PolicyBundle,
  options: ApplyOptions,
  log: (m: string) => void,
): Promise<{ applied: boolean; lines: string[]; serverToken?: string }> {
  const lines: string[] = [];
  const policies = access.policies ?? [];
  const permissions = access.permissions ?? [];
  const needsServer = accessUsesServerRole(access);

  for (const policy of policies) {
    lines.push(`policy: upsert ${policy.name}`);
  }
  for (const perm of permissions) {
    lines.push(
      `permission: ${perm.action} on ${perm.collection} (${perm.policy ?? "policy"})`,
    );
  }
  if (needsServer) {
    lines.push("server: ensure dkit Server role + DIRECTUS_SERVER_TOKEN");
  }

  if (options.dryRun) return { applied: false, lines };

  let serverRoleId: string | undefined;
  let serverToken: string | undefined;
  if (needsServer) {
    const identity = await ensureDkitServerIdentity(client, {
      preferredToken: options.existingServerToken,
      onLog: log,
    });
    serverRoleId = identity.roleId;
    serverToken = identity.token;
  }

  // fields must be a comma string — array form can return an incomplete policy list on Directus 12
  const existing = await http<
    { data?: Array<{ id: string; name: string }> } | Array<{ id: string; name: string }>
  >(client, {
    path: "/policies",
    method: "GET",
    params: { limit: -1, fields: "id,name" },
  });

  const list = Array.isArray(existing) ? existing : (existing.data ?? []);
  const byName = new Map(list.map((p) => [p.name, p.id]));
  const policyIds = new Map<string, string>();

  for (const policy of policies) {
    const existingId = byName.get(policy.name);
    if (existingId) {
      log(`→ Reusing existing policy ${policy.name}`);
      policyIds.set(policy.name, existingId);
      continue;
    }
    log(`→ Creating policy ${policy.name}…`);
    const created = await http<{ data?: { id: string }; id?: string }>(client, {
      path: "/policies",
      method: "POST",
      body: policy,
    });
    const id = created.data?.id ?? created.id;
    if (!id) throw new Error(`Failed to create policy ${policy.name}`);
    policyIds.set(policy.name, id);
    byName.set(policy.name, id);
  }

  let warnedCoreFlat = false;

  for (const perm of permissions) {
    const policyRef = perm.policy;
    const policyId =
      (policyRef && policyIds.get(policyRef)) ||
      (policyRef && byName.get(policyRef)) ||
      policyRef;
    if (!policyId) {
      throw new Error(
        `Permission for ${perm.collection}/${perm.action} references unknown policy "${policyRef}"`,
      );
    }
    const { policy: _p, ...rest } = perm;
    const body = { ...rest, policy: policyId };

    try {
      await http(client, {
        path: "/permissions",
        method: "POST",
        body,
      });
    } catch (err) {
      const msg = toError(err).message.toLowerCase();
      if (msg.includes("unique") || msg.includes("already")) {
        continue;
      }
      if (
        isCustomPermissionRulesRestricted(err) ||
        permissionHasCustomRules(rest as Record<string, unknown>)
      ) {
        if (!warnedCoreFlat) {
          log(
            "⚠ Directus Core blocks custom permission rules (row filters / field subsets). Using flat fields:['*'] — UI should filter published status. Add a Directus license for server-side filters.",
          );
          warnedCoreFlat = true;
        }
        try {
          await http(client, {
            path: "/permissions",
            method: "POST",
            body: toCoreFlatPermission(body as Record<string, unknown>),
          });
        } catch (flatErr) {
          const flatMsg = toError(flatErr).message.toLowerCase();
          if (flatMsg.includes("unique") || flatMsg.includes("already")) {
            continue;
          }
          throw toError(
            flatErr,
            `Failed to create flat permission on ${perm.collection}/${perm.action}`,
          );
        }
        continue;
      }
      throw toError(
        err,
        `Failed to create permission on ${perm.collection}/${perm.action}`,
      );
    }
  }

  for (const row of access.access ?? []) {
    const policyId =
      policyIds.get(row.policy) ?? byName.get(row.policy) ?? row.policy;
    // Directus 12: public = access row with role=null + user=null (no Public role entity)
    // `$server` → shared least-privilege role (DIRECTUS_SERVER_TOKEN).
    let role: string | null;
    let user: string | null;
    if (row.role === "$public") {
      role = null;
      user = null;
    } else if (row.role === DKIT_SERVER_ROLE_SENTINEL) {
      if (!serverRoleId) {
        throw new Error(
          `Access row for ${row.policy} uses $server but server identity was not provisioned`,
        );
      }
      role = serverRoleId;
      user = null;
    } else {
      role = row.role ?? null;
      user = row.user ?? null;
    }
    try {
      await http(client, {
        path: "/access",
        method: "POST",
        body: { role, user, policy: policyId, sort: row.sort ?? null },
      });
    } catch (err) {
      // Already linked is fine on re-run
      const msg = toError(err).message.toLowerCase();
      if (msg.includes("unique") || msg.includes("already")) {
        log(`→ Access link already exists for ${row.policy}`);
        continue;
      }
      throw toError(err, `Failed to link access for policy ${row.policy}`);
    }
  }

  log("✓ Access policies applied");
  return { applied: true, lines, serverToken };
}

async function applyFlows(
  client: DkitDirectusClient,
  flows: FlowsBundle,
  options: ApplyOptions,
  log: (m: string) => void,
): Promise<{ applied: boolean; lines: string[] }> {
  const lines: string[] = [];
  for (const flow of flows.flows ?? []) {
    lines.push(`flow: create ${flow.name}`);
  }
  if (options.dryRun) return { applied: false, lines };

  const existing = await http<
    { data?: Array<{ id: string; name: string }> } | Array<{ id: string; name: string }>
  >(client, {
    path: "/flows",
    method: "GET",
    params: { limit: -1, fields: ["id", "name"] },
  });
  const list = Array.isArray(existing) ? existing : (existing.data ?? []);
  const byName = new Map(list.map((f) => [f.name, f.id]));

  for (const flow of flows.flows ?? []) {
    if (byName.has(flow.name)) {
      log(`→ Reusing existing flow ${flow.name}`);
      continue;
    }
    const { id: _id, ...rest } = flow;
    await http(client, { path: "/flows", method: "POST", body: rest });
  }

  for (const op of flows.operations ?? []) {
    await http(client, { path: "/operations", method: "POST", body: op });
  }

  log("✓ Flows applied");
  return { applied: true, lines };
}

async function applySeed(
  client: DkitDirectusClient,
  url: string,
  seed: SeedBundle,
  options: ApplyOptions,
  log: (m: string) => void,
  singletons: Set<string> = new Set(),
): Promise<{ applied: boolean; lines: string[] }> {
  const lines: string[] = [];
  if (seed.files?.length) {
    lines.push(`seed: ${seed.files.length} file(s)`);
  }
  for (const [collection, items] of Object.entries(seed.items ?? {})) {
    lines.push(`seed: ${items.length} item(s) → ${collection}`);
  }
  if (options.dryRun) return { applied: false, lines };

  // Directus usually assigns its own file UUIDs — map seed ids → actual ids
  const fileIdMap = new Map<string, string>();
  for (const file of seed.files ?? []) {
    try {
      const { id: actualId, created } = await upsertSeedFile(client, url, file);
      fileIdMap.set(file.id, actualId);
      if (created) {
        log(
          actualId === file.id
            ? `→ Seed uploaded file ${actualId}`
            : `→ Seed uploaded file ${file.filename_download} → ${actualId}`,
        );
      } else {
        log(`→ Seed reused file ${actualId}`);
      }
    } catch (err) {
      throw wrapSeedError(`upload file ${file.filename_download}`, err);
    }
  }

  for (const [collection, items] of Object.entries(seed.items ?? {})) {
    for (const item of items) {
      const remapped = remapSeedFileRefs(item, fileIdMap);
      const label =
        typeof remapped.id === "string" || typeof remapped.id === "number"
          ? `${collection}/${remapped.id}`
          : collection;
      try {
        const outcome = singletons.has(collection)
          ? await upsertSeedSingleton(client, collection, remapped)
          : await upsertSeedItem(client, collection, remapped);
        if (outcome === "created") log(`→ Seed created ${label}`);
        else if (outcome === "updated") log(`→ Seed updated ${label}`);
        else log(`→ Seed skipped ${label} (already exists)`);
      } catch (err) {
        throw wrapSeedError(`upsert ${label}`, err);
      }
    }
  }
  log("✓ Seed data applied");
  return { applied: true, lines };
}

function wrapSeedError(step: string, err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  return new Error(`Seed ${step} failed: ${msg}`);
}

function remapSeedFileRefs(
  item: Record<string, unknown>,
  fileIdMap: Map<string, string>,
): Record<string, unknown> {
  if (fileIdMap.size === 0) return item;
  const next: Record<string, unknown> = { ...item };
  for (const [key, value] of Object.entries(next)) {
    if (typeof value === "string" && fileIdMap.has(value)) {
      next[key] = fileIdMap.get(value);
    }
  }
  return next;
}

async function upsertSeedFile(
  client: DkitDirectusClient,
  url: string,
  file: NonNullable<SeedBundle["files"]>[number],
): Promise<{ id: string; created: boolean }> {
  // Prefer stable seed id when Directus accepted it on a prior run
  if (await seedFileExists(client, file.id)) {
    return { id: file.id, created: false };
  }

  const byName = await findSeedFileByFilename(client, file.filename_download);
  if (byName) return { id: byName, created: false };

  const token =
    typeof client.getToken === "function" ? await client.getToken() : null;
  if (!token) {
    throw new Error(
      "Cannot upload seed files: Directus client has no static token.",
    );
  }

  if (!file.data_base64) {
    throw new Error(
      `Seed file ${file.filename_download} has no data_base64 (path not resolved).`,
    );
  }
  const bytes = Buffer.from(file.data_base64, "base64");
  const blob = new Blob([bytes], {
    type: file.type ?? "application/octet-stream",
  });
  const form = new FormData();
  // Hint only — many Directus versions ignore this and mint their own UUID
  form.append("id", file.id);
  form.append("title", file.title ?? file.filename_download);
  form.append("file", blob, file.filename_download);

  const base = url.replace(/\/$/, "");
  const res = await fetch(`${base}/files`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Seed file upload failed (${res.status}): ${text}`);
  }

  const payload = (await res.json()) as {
    data?: { id?: string };
    id?: string;
  };
  const actualId = payload.data?.id ?? payload.id;
  if (!actualId) {
    throw new Error(
      `Seed file upload returned no id for ${file.filename_download}`,
    );
  }
  return { id: actualId, created: true };
}

async function seedFileExists(
  client: DkitDirectusClient,
  id: string,
): Promise<boolean> {
  try {
    await http(client, {
      path: `/files/${id}`,
      method: "GET",
      params: { fields: "id" },
    });
    return true;
  } catch (err) {
    // Directus often returns FORBIDDEN (not 404) for missing files
    if (isNotFound(err) || isForbidden(err)) return false;
    throw err;
  }
}

async function findSeedFileByFilename(
  client: DkitDirectusClient,
  filename: string,
): Promise<string | null> {
  try {
    const res = await http<
      Array<{ id: string }> | { data?: Array<{ id: string }> }
    >(client, {
      path: "/files",
      method: "GET",
      params: {
        limit: 1,
        fields: "id",
        // SDK expects filter as a JSON string
        filter: JSON.stringify({ filename_download: { _eq: filename } }),
      },
    });
    const list = Array.isArray(res) ? res : (res.data ?? []);
    return list[0]?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Singletons reject POST and `/items/:id` — upsert via PATCH `/items/:collection`
 * (Directus `upsertSingleton`).
 */
async function upsertSeedSingleton(
  client: DkitDirectusClient,
  collection: string,
  item: Record<string, unknown>,
): Promise<"created" | "updated"> {
  let existed = false;
  try {
    const res = await http<
      | { id?: string | number }
      | { data?: { id?: string | number } | null }
    >(client, {
      path: `/items/${collection}`,
      method: "GET",
      params: { fields: "id" },
    });
    const row: { id?: string | number } | null =
      res && typeof res === "object" && "data" in res
        ? (res.data ?? null)
        : (res as { id?: string | number });
    existed = Boolean(row && row.id != null);
  } catch {
    existed = false;
  }

  // On create, keep seed id so FK/file refs stay stable; on update, don't rewrite pk
  if (!existed) {
    await http(client, {
      path: `/items/${collection}`,
      method: "PATCH",
      body: item,
    });
    return "created";
  }

  const { id: _id, ...rest } = item;
  const { scalars, nested } = await splitNestedSeedArrays(
    client,
    collection,
    rest,
  );
  await http(client, {
    path: `/items/${collection}`,
    method: "PATCH",
    body: scalars,
  });
  // Singleton has no stable path id — resolve via GET after scalars patch
  const singletonId = await readSingletonId(client, collection);
  if (singletonId != null) {
    for (const [field, rows] of nested) {
      await upsertNestedSeedRows(client, collection, singletonId, field, rows);
    }
  }
  return "updated";
}

/** Create-or-update seed rows so `dkit add --seed` is safe to re-run. */
async function upsertSeedItem(
  client: DkitDirectusClient,
  collection: string,
  item: Record<string, unknown>,
): Promise<"created" | "updated" | "skipped"> {
  const id = item.id;
  if (typeof id === "string" || typeof id === "number") {
    const exists = await seedItemExists(client, collection, id);
    if (exists) {
      const { id: _id, ...rest } = item;
      const { scalars, nested } = await splitNestedSeedArrays(
        client,
        collection,
        rest,
      );
      // Nested O2M (translations) must be upserted by row — re-POSTing
      // nested objects without ids duplicates rows and trips unique slugs.
      await http(client, {
        path: `/items/${collection}/${id}`,
        method: "PATCH",
        body: scalars,
      });
      for (const [field, rows] of nested) {
        await upsertNestedSeedRows(client, collection, id, field, rows);
      }
      return "updated";
    }
    await http(client, {
      path: `/items/${collection}`,
      method: "POST",
      body: item,
    });
    return "created";
  }

  // Junction / rows without a stable id — skip when matching scalars already exist
  if (await seedItemMatches(client, collection, item)) {
    return "skipped";
  }

  try {
    await http(client, {
      path: `/items/${collection}`,
      method: "POST",
      body: item,
    });
    return "created";
  } catch (err) {
    if (isUniqueViolation(err)) return "skipped";
    throw err;
  }
}

/**
 * Pull O2M object arrays (translations, …) out of the parent PATCH body.
 * JSON list fields (e.g. settings.social_links) stay on the parent.
 */
async function splitNestedSeedArrays(
  client: DkitDirectusClient,
  collection: string,
  item: Record<string, unknown>,
): Promise<{
  scalars: Record<string, unknown>;
  nested: Array<[string, Record<string, unknown>[]]>;
}> {
  const scalars: Record<string, unknown> = {};
  const nested: Array<[string, Record<string, unknown>[]]> = [];
  for (const [key, value] of Object.entries(item)) {
    if (isPlainObjectArray(value)) {
      const relation = await resolveO2MRelation(client, collection, key);
      if (relation) nested.push([key, value]);
      else scalars[key] = value;
    } else {
      scalars[key] = value;
    }
  }
  return { scalars, nested };
}

type O2MRelation = { manyCollection: string; manyField: string };

const o2mRelationCache = new Map<string, O2MRelation | null>();

function relationMeta(row: Record<string, unknown>): Record<string, unknown> {
  const meta = row.meta;
  if (meta && typeof meta === "object" && !Array.isArray(meta)) {
    return meta as Record<string, unknown>;
  }
  return row;
}

async function resolveO2MRelation(
  client: DkitDirectusClient,
  oneCollection: string,
  oneField: string,
): Promise<O2MRelation | null> {
  const cacheKey = `${oneCollection}:${oneField}`;
  if (o2mRelationCache.has(cacheKey)) return o2mRelationCache.get(cacheKey)!;

  try {
    const res = await http<
      | Array<Record<string, unknown>>
      | { data?: Array<Record<string, unknown>> }
    >(client, {
      path: "/relations",
      method: "GET",
      params: { limit: -1 },
    });
    const list = Array.isArray(res) ? res : (res.data ?? []);
    const match = list.find((row) => {
      const meta = relationMeta(row);
      return (
        meta.one_collection === oneCollection && meta.one_field === oneField
      );
    });
    const meta = match ? relationMeta(match) : null;
    const resolved =
      meta &&
      typeof meta.many_collection === "string" &&
      typeof meta.many_field === "string"
        ? {
            manyCollection: meta.many_collection,
            manyField: meta.many_field,
          }
        : null;
    o2mRelationCache.set(cacheKey, resolved);
    return resolved;
  } catch {
    o2mRelationCache.set(cacheKey, null);
    return null;
  }
}

/**
 * Upsert nested O2M seed rows (translations) one-by-one so re-runs update
 * existing locale/slug rows instead of inserting duplicates.
 */
async function upsertNestedSeedRows(
  client: DkitDirectusClient,
  parentCollection: string,
  parentId: string | number,
  field: string,
  rows: Record<string, unknown>[],
): Promise<void> {
  const relation = await resolveO2MRelation(client, parentCollection, field);
  if (!relation) {
    // Fall back to nested PATCH with ids when relation meta is unavailable
    const existing = await readNestedRows(client, parentCollection, parentId, field);
    await http(client, {
      path: `/items/${parentCollection}/${parentId}`,
      method: "PATCH",
      body: {
        [field]: rows.map((row) => attachMatchingNestedId(row, existing)),
      },
    });
    return;
  }

  for (const row of rows) {
    const existingId = await findNestedSeedRowId(
      client,
      relation,
      parentId,
      row,
    );
    if (existingId != null) {
      const { id: _id, ...rest } = row;
      await http(client, {
        path: `/items/${relation.manyCollection}/${existingId}`,
        method: "PATCH",
        body: { ...rest, [relation.manyField]: parentId },
      });
    } else {
      await http(client, {
        path: `/items/${relation.manyCollection}`,
        method: "POST",
        body: { ...row, [relation.manyField]: parentId },
      });
    }
  }
}

async function findNestedSeedRowId(
  client: DkitDirectusClient,
  relation: O2MRelation,
  parentId: string | number,
  row: Record<string, unknown>,
): Promise<string | number | null> {
  if (typeof row.id === "string" || typeof row.id === "number") return row.id;

  const locale = nestedLocaleCode(row.languages_code);
  if (locale) {
    const byLocale = await queryNestedRowId(client, relation.manyCollection, {
      _and: [
        { [relation.manyField]: { _eq: parentId } },
        { languages_code: { _eq: locale } },
      ],
    });
    if (byLocale != null) return byLocale;

    // Reclaim orphans left by prior nested PATCHes (deselect nullify)
    const orphan = await queryNestedRowId(client, relation.manyCollection, {
      _and: [
        { [relation.manyField]: { _null: true } },
        { languages_code: { _eq: locale } },
      ],
    });
    if (orphan != null) return orphan;
  }

  const slug = typeof row.slug === "string" ? row.slug : null;
  if (slug) {
    // Unique slug may already exist (prior seed / orphan) — reuse that row
    const bySlug = await queryNestedRowId(client, relation.manyCollection, {
      slug: { _eq: slug },
    });
    if (bySlug != null) return bySlug;
  }

  return null;
}

async function queryNestedRowId(
  client: DkitDirectusClient,
  collection: string,
  filter: Record<string, unknown>,
): Promise<string | number | null> {
  try {
    const res = await http<
      Array<{ id?: string | number }> | { data?: Array<{ id?: string | number }> }
    >(client, {
      path: `/items/${collection}`,
      method: "GET",
      params: {
        limit: 1,
        fields: "id",
        filter,
      },
    });
    const list = Array.isArray(res) ? res : (res.data ?? []);
    const id = list[0]?.id;
    return typeof id === "string" || typeof id === "number" ? id : null;
  } catch {
    return null;
  }
}

async function readNestedRows(
  client: DkitDirectusClient,
  parentCollection: string,
  parentId: string | number,
  field: string,
): Promise<Record<string, unknown>[]> {
  try {
    const res = await http<
      Record<string, unknown> | { data?: Record<string, unknown> | null }
    >(client, {
      path: `/items/${parentCollection}/${parentId}`,
      method: "GET",
      params: { fields: `id,${field}.id,${field}.languages_code,${field}.slug` },
    });
    const current = unwrapItem(res);
    const rows = current?.[field];
    return isPlainObjectArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

async function readSingletonId(
  client: DkitDirectusClient,
  collection: string,
): Promise<string | number | null> {
  try {
    const res = await http<
      Record<string, unknown> | { data?: Record<string, unknown> | null }
    >(client, {
      path: `/items/${collection}`,
      method: "GET",
      params: { fields: "id" },
    });
    const row = unwrapItem(res);
    const id = row?.id;
    return typeof id === "string" || typeof id === "number" ? id : null;
  } catch {
    return null;
  }
}

function unwrapItem(
  res: Record<string, unknown> | { data?: Record<string, unknown> | null },
): Record<string, unknown> | null {
  if (res && typeof res === "object" && "data" in res) {
    const data = (res as { data?: unknown }).data;
    return data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  }
  if (res && typeof res === "object" && !Array.isArray(res)) {
    return res as Record<string, unknown>;
  }
  return null;
}

function attachMatchingNestedId(
  seedRow: Record<string, unknown>,
  existingRows: Record<string, unknown>[],
): Record<string, unknown> {
  if (seedRow.id != null) return seedRow;

  const seedLocale = nestedLocaleCode(seedRow.languages_code);
  if (seedLocale) {
    const byLocale = existingRows.find(
      (row) => nestedLocaleCode(row.languages_code) === seedLocale,
    );
    if (byLocale?.id != null) return { ...seedRow, id: byLocale.id };
  }

  const seedSlug = typeof seedRow.slug === "string" ? seedRow.slug : null;
  if (seedSlug) {
    const bySlug = existingRows.find((row) => row.slug === seedSlug);
    if (bySlug?.id != null) return { ...seedRow, id: bySlug.id };
  }

  return seedRow;
}

function nestedLocaleCode(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "code" in value) {
    const code = (value as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function isPlainObjectArray(value: unknown): value is Record<string, unknown>[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((row) => row != null && typeof row === "object" && !Array.isArray(row))
  );
}

/** True when a row already matches all scalar fields (e.g. M2M junction). */
async function seedItemMatches(
  client: DkitDirectusClient,
  collection: string,
  item: Record<string, unknown>,
): Promise<boolean> {
  const filter: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(item)) {
    if (value === null || value === undefined) continue;
    if (typeof value === "object") continue;
    filter[key] = { _eq: value };
  }
  if (Object.keys(filter).length === 0) return false;

  try {
    const res = await http<
      Array<{ id?: string | number }> | { data?: Array<{ id?: string | number }> }
    >(client, {
      path: `/items/${collection}`,
      method: "GET",
      params: {
        limit: 1,
        fields: "id",
        filter,
      },
    });
    const list = Array.isArray(res) ? res : (res.data ?? []);
    return list.length > 0;
  } catch {
    return false;
  }
}

async function seedItemExists(
  client: DkitDirectusClient,
  collection: string,
  id: string | number,
): Promise<boolean> {
  try {
    await http(client, {
      path: `/items/${collection}/${id}`,
      method: "GET",
      params: { fields: "id" },
    });
    return true;
  } catch (err) {
    // Missing rows can surface as FORBIDDEN depending on permissions
    if (isNotFound(err) || isForbidden(err)) return false;
    throw err;
  }
}

function isNotFound(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    /\b404\b/.test(msg) ||
    /RECORD_NOT_FOUND/i.test(msg) ||
    /doesn't exist/i.test(msg) ||
    /does not exist/i.test(msg)
  );
}

function isForbidden(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b403\b/.test(msg) || /FORBIDDEN/i.test(msg);
}

function isUniqueViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /RECORD_NOT_UNIQUE/i.test(msg) || /has to be unique/i.test(msg);
}
