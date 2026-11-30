import {
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import type { FaqItem, GetFaqItemsOptions } from "./types";

export type { FaqItem, GetFaqItemsOptions } from "./types";

const FAQ_FIELDS = [
  "id",
  "status",
  "sort",
  "question",
  "answer",
  "category",
] as const;

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

/** FAQ items, ordered by sort then question. Defaults to status=published. */
export async function getFaqItems(
  options: GetFaqItemsOptions = {},
): Promise<FaqItem[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.faq_items) {
    dkitQueryFailed(
      'collections.faq_items missing from lib/dkit/config — re-run `dkit add faq`',
    );
    return [];
  }
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [];
  if (status) and.push(status);
  if (options.category) {
    and.push({ category: { _eq: options.category } });
  }
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.faq_items, {
        filter: and.length ? { _and: and } : undefined,
        fields: [...FAQ_FIELDS],
        sort: options.sort ?? ["sort", "question"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    dkitQueryFailed(
      `getFaqItems failed (collection=${collections.faq_items})`,
      err,
    );
    return [];
  }
}

export async function getFaqItemById(id: string): Promise<FaqItem | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.faq_items) return null;
  try {
    return await client.request(
      readItem(collections.faq_items, id, {
        fields: [...FAQ_FIELDS],
      }),
    );
  } catch (err) {
    dkitQueryFailed(`getFaqItemById(${id}) failed`, err);
    return null;
  }
}
