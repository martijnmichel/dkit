/**
 * Shared Directus query helpers for module services.
 * Installed as `lib/dkit/helpers.ts` on init/add.
 * Safe to edit.
 */

/** Default status=published; pass `status: null` to skip the filter. */
export function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

/** Directus rejects `limit=undefined` — only send a finite number. */
export function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}
