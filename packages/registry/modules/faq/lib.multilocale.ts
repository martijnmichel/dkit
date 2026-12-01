import {
  dkitQueryFailed,
  getDirectus,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import {
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  FaqItem,
  FaqItemRow,
  GetFaqItemsOptions,
} from "./types.multilocale";

export type {
  FaqItem,
  FaqItemRow,
  FaqItemTranslation,
  GetFaqItemsOptions,
} from "./types.multilocale";

function flattenFaqItem(row: FaqItemRow, locale: string): FaqItem | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      status: r.status,
      sort: r.sort ?? null,
      question: t.question,
      answer: t.answer,
      category: t.category ?? null,
    }),
    { required: ["question", "answer"] },
  );
}

const FAQ_FIELDS = [
  "id",
  "status",
  "sort",
  { translations: ["id", "languages_code", "question", "answer", "category"] },
] as const;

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
  const and: object[] = [requireLocaleTranslation(locale, ["question", "answer"])];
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
        sort: options.sort ?? ["sort"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as FaqItemRow[])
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
    const row = (rows as FaqItemRow[])[0];
    return row ? flattenFaqItem(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getFaqItemById(${id}) failed`, err);
    return null;
  }
}
