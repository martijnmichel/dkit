import {
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";
import type { FaqItem, FaqItemTranslation, GetFaqItemsOptions } from "./types";

export type { FaqItem, FaqItemTranslation, GetFaqItemsOptions } from "./types";

function pickTranslation<
  T extends { languages_code?: string | { code?: string } },
>(rows: T[] | null | undefined, locale: string): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return (
    rows.find((r) => {
      const code =
        typeof r.languages_code === "string"
          ? r.languages_code
          : r.languages_code?.code;
      return code === locale;
    }) ?? rows[0]
  );
}

async function resolveLocale(explicit?: string | null): Promise<string> {
  if (explicit) return explicit;
  try {
    const req = await getRequestLocale();
    if (req) return req;
  } catch {}
  return defaultLocale;
}

function flattenFaqItem(row: Record<string, unknown>, locale: string): FaqItem {
  const trans = pickTranslation(
    row.translations as FaqItemTranslation[] | undefined,
    locale,
  );
  return {
    id: row.id as string,
    status: row.status as FaqItem["status"],
    sort: (row.sort as number | null) ?? null,
    question: trans?.question ?? "",
    answer: trans?.answer ?? "",
    category: trans?.category ?? null,
  };
}

const FAQ_FIELDS = [
  "id",
  "status",
  "sort",
  { translations: ["id", "languages_code", "question", "answer", "category"] },
] as const;

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

function translationsFilter(locale: string) {
  return { languages_code: { _eq: locale } };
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
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [];
  if (status) and.push(status);
  if (options.category) {
    and.push({
      translations: {
        _and: [
          { languages_code: { _eq: locale } },
          { category: { _eq: options.category } },
        ],
      },
    });
  }
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.faq_items, {
        filter: and.length ? { _and: and } : undefined,
        deep: { translations: { _filter: translationsFilter(locale) } } as Record<string, unknown>,
        fields: [...FAQ_FIELDS],
        sort: options.sort ?? ["sort", "question"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as Record<string, unknown>[]).map((r) => flattenFaqItem(r, locale));
  } catch (err) {
    dkitQueryFailed(`getFaqItems failed (collection=${collections.faq_items})`, err);
    return [];
  }
}

export async function getFaqItemById(
  id: string,
  options: { locale?: string } = {},
): Promise<FaqItem | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.faq_items) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.faq_items, id, {
        fields: [...FAQ_FIELDS],
      }),
    );
    return row ? flattenFaqItem(row as Record<string, unknown>, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getFaqItemById(${id}) failed`, err);
    return null;
  }
}
