/**
 * Shared Directus query helpers for module services.
 * Installed as `lib/dkit/helpers.ts` on init/add.
 * Safe to edit.
 */

/** Sort key or its descending form (`published_at` | `-published_at`). */
export type DkitSortField<T extends string> = T | `-${T}`;

/**
 * Default status=published; pass `status: null` to skip the filter.
 * Generic so `_eq` keeps the collection's status union (not widened to `string`).
 */
export function statusFilter<S extends string = "published">(
  status?: S | null,
  fallback: S = "published" as S,
): { status: { _eq: S } } | undefined {
  if (status === null) return undefined;
  return { status: { _eq: status ?? fallback } };
}

/** Directus rejects `limit=undefined` — only send a finite number. */
export function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}
