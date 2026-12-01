/**
 * Shared Directus query helpers for module services.
 * Installed as `lib/dkit/helpers.ts` on init/add.
 * Safe to edit.
 */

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

/** Default page size for `get*Page` helpers / infinite list blocks. */
export const DEFAULT_PAGE_SIZE = 12;

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export type Paginated<T> = {
  data: T[];
  pagination: Pagination;
};

/** Build a `Paginated` result from a page of rows + total count. */
export function toPaginated<T>(
  data: T[],
  page: number,
  limit: number,
  total: number,
): Paginated<T> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, limit);
  const safeTotal = Math.max(0, total);
  return {
    data,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: safeTotal,
      hasMore: safePage * safeLimit < safeTotal,
    },
  };
}

/** Parse Directus `aggregate({ count: '*' })` row into a number. */
export function aggregateCount(rows: unknown): number {
  if (!Array.isArray(rows) || rows.length === 0) return 0;
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) return 0;
  const raw = row.count;
  if (typeof raw === "number") return raw;
  if (typeof raw === "string") return Number(raw) || 0;
  if (raw && typeof raw === "object" && "*" in (raw as object)) {
    const n = (raw as Record<string, unknown>)["*"];
    if (typeof n === "number") return n;
    if (typeof n === "string") return Number(n) || 0;
  }
  return 0;
}
