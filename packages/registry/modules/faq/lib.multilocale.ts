import {
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import {
  isUsableTranslation,
  pickTranslation,
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
} from "@/lib/dkit/i18n";
import type { FaqItem, FaqItemTranslation, GetFaqItemsOptions } from "./types";

export type { FaqItem, FaqItemTranslation, GetFaqItemsOptions } from "./types";

function flattenFaqItem(row: Record<string, unknown>, locale: string): FaqItem | null {
  const trans = pickTranslation(
    row.translations as FaqItemTranslation[] | undefined,
    locale,
  );
  if (!isUsableTranslation(trans, ["question", "answer"])) return null;

  return {
    id: row.id as string,
    status: row.status as FaqItem["status"],
    sort: (row.sort as number | null) ?? null,
    question: trans!.question!,
    answer: trans!.answer!,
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
  const and: Record<string, unknown>[] = [
    requireLocaleTranslation(locale, ["question", "answer"]),
  ];
  if (status) and.unshift(status);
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
        filter: { _and: and },
        deep: translationsDeepFilter(locale),
        fields: [...FAQ_FIELDS],
        sort: options.sort ?? ["sort", "question"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as Record<string, unknown>[])
      .map((r) => flattenFaqItem(r, locale))
      .filter((f): f is FaqItem => f != null);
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
    const rows = await client.request(
      readItems(collections.faq_items, {
        filter: {
          _and: [
            { id: { _eq: id } },
            requireLocaleTranslation(locale, ["question", "answer"]),
          ],
        },
        deep: translationsDeepFilter(locale),
        fields: [...FAQ_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as Record<string, unknown>[])[0];
    return row ? flattenFaqItem(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getFaqItemById(${id}) failed`, err);
    return null;
  }
}
