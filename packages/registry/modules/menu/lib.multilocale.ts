import {
  directusAssetUrl,
  directusFileId,
  queryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import {
  requireLocaleTranslation,
  requireLocaleTranslationBySlug,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  DirectusFileRef,
  GetMenuAllergensOptions,
  GetMenuBySlugOptions,
  GetMenuDietaryOptions,
  GetMenuItemBySlugOptions,
  GetMenuItemsOptions,
  GetMenuSectionBySlugOptions,
  GetMenuSectionsOptions,
  GetMenusOptions,
  GetMenuTreeOptions,
  Menu,
  MenuAllergen,
  MenuAllergenRow,
  MenuDietary,
  MenuDietaryRow,
  MenuItem,
  MenuItemRow,
  MenuItemVariant,
  MenuItemVariantRow,
  MenuRow,
  MenuSection,
  MenuSectionRow,
} from "./types.multilocale";

export type {
  AllergenTranslation,
  DietaryTranslation,
  DirectusFileRef,
  FormatMenuItemPriceOptions,
  GetMenuAllergensOptions,
  GetMenuBySlugOptions,
  GetMenuDietaryOptions,
  GetMenuItemBySlugOptions,
  GetMenuItemsOptions,
  GetMenuSectionBySlugOptions,
  GetMenuSectionsOptions,
  GetMenusOptions,
  GetMenuTreeOptions,
  Menu,
  MenuAllergen,
  MenuAllergenRow,
  MenuDietary,
  MenuDietaryRow,
  MenuItem,
  MenuItemRow,
  MenuItemTranslation,
  MenuItemVariant,
  MenuItemVariantRow,
  MenuItemVariantTranslation,
  MenuItemsAllergensRow,
  MenuItemsDietaryRow,
  MenuRow,
  MenuSection,
  MenuSectionRow,
  MenuSectionTranslation,
  MenuTranslation,
} from "./types.multilocale";

/* ── locale → public shapes ── */

function flattenAllergen(
  row: MenuAllergenRow,
  locale: string,
): MenuAllergen | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      title: t.title,
      slug: r.slug,
      code: r.code ?? null,
      sort: r.sort ?? null,
    }),
    { required: ["title"] },
  );
}

function flattenDietary(
  row: MenuDietaryRow,
  locale: string,
): MenuDietary | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      title: t.title,
      slug: r.slug,
      sort: r.sort ?? null,
    }),
    { required: ["title"] },
  );
}

function flattenVariant(
  row: MenuItemVariantRow,
  locale: string,
): MenuItemVariant | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      label: t.label,
      price: r.price ?? null,
      price_label: t.price_label ?? null,
      sort: r.sort ?? null,
    }),
    { required: ["label"] },
  );
}

function flattenAllergenM2M(
  rows: MenuItemRow["allergens"],
  locale: string,
): MenuAllergen[] {
  const out: MenuAllergen[] = [];
  if (!Array.isArray(rows)) return out;
  for (const row of rows) {
    const related = row.allergens_id;
    if (related && typeof related === "object" && "id" in related) {
      const flat = flattenAllergen(related, locale);
      if (flat) out.push(flat);
    }
  }
  return out;
}

function flattenDietaryM2M(
  rows: MenuItemRow["dietary"],
  locale: string,
): MenuDietary[] {
  const out: MenuDietary[] = [];
  if (!Array.isArray(rows)) return out;
  for (const row of rows) {
    const related = row.dietary_id;
    if (related && typeof related === "object" && "id" in related) {
      const flat = flattenDietary(related, locale);
      if (flat) out.push(flat);
    }
  }
  return out;
}

function mapVariants(
  rows: MenuItemVariantRow[] | null | undefined,
  locale: string,
): MenuItemVariant[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => flattenVariant(r, locale))
    .filter((v): v is MenuItemVariant => v != null)
    .sort(
      (a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.label.localeCompare(b.label),
    );
}

function flattenItem(row: MenuItemRow, locale: string): MenuItem | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      status: r.status,
      title: t.title,
      slug: t.slug,
      description: t.description ?? null,
      price: r.price ?? null,
      price_label: t.price_label ?? null,
      image: r.image,
      featured: r.featured ?? null,
      sort: r.sort ?? null,
      allergens: flattenAllergenM2M(r.allergens, locale),
      dietary: flattenDietaryM2M(r.dietary, locale),
      variants: mapVariants(r.variants, locale),
    }),
    { required: ["title", "slug"] },
  );
}

function flattenSection(row: MenuSectionRow, locale: string): MenuSection | null {
  return withLocale(
    row,
    locale,
    (r, t) => {
      let items: MenuItem[] | null = null;
      if (Array.isArray(r.items)) {
        items = r.items
          .filter((i) => i.status === "published" || !i.status)
          .map((i) => flattenItem(i, locale))
          .filter((i): i is MenuItem => i != null)
          .sort(
            (a, b) =>
              (a.sort ?? 0) - (b.sort ?? 0) || a.title.localeCompare(b.title),
          );
      }
      return {
        id: r.id,
        status: r.status,
        title: t.title,
        slug: t.slug,
        description: t.description ?? null,
        sort: r.sort ?? null,
        items,
      };
    },
    { required: ["title", "slug"] },
  );
}

function flattenMenu(row: MenuRow, locale: string): Menu | null {
  return withLocale(
    row,
    locale,
    (r, t) => {
      let sections: MenuSection[] | null = null;
      if (Array.isArray(r.sections)) {
        sections = r.sections
          .filter((s) => s.status === "published" || !s.status)
          .map((s) => flattenSection(s, locale))
          .filter((s): s is MenuSection => s != null)
          .sort(
            (a, b) =>
              (a.sort ?? 0) - (b.sort ?? 0) || a.title.localeCompare(b.title),
          );
      }
      return {
        id: r.id,
        status: r.status,
        title: t.title,
        slug: t.slug,
        currency: r.currency,
        summary: t.summary ?? null,
        sort: r.sort ?? null,
        sections,
      };
    },
    { required: ["title", "slug"] },
  );
}

/* ── field lists ── */

const ALLERGEN_FIELDS = [
  "id",
  "slug",
  "code",
  "sort",
  { translations: ["id", "languages_code", "title"] },
] as const;

const DIETARY_FIELDS = [
  "id",
  "slug",
  "sort",
  { translations: ["id", "languages_code", "title"] },
] as const;

const VARIANT_FIELDS = [
  "id",
  "price",
  "sort",
  { translations: ["id", "languages_code", "label", "price_label"] },
] as const;

const MENU_LIST_FIELDS = [
  "id",
  "status",
  "currency",
  "sort",
  { translations: ["id", "languages_code", "title", "slug", "summary"] },
] as const;

const SECTION_FIELDS = [
  "id",
  "status",
  "sort",
  {
    menu: [
      "id",
      "currency",
      { translations: ["id", "languages_code", "title", "slug"] },
    ],
  },
  { translations: ["id", "languages_code", "title", "slug", "description"] },
] as const;

const ITEM_FIELDS = [
  "id",
  "status",
  "price",
  "image",
  "featured",
  "sort",
  {
    section: [
      "id",
      { translations: ["id", "languages_code", "title", "slug"] },
      {
        menu: [
          "id",
          "currency",
          { translations: ["id", "languages_code", "title", "slug"] },
        ],
      },
    ],
  },
  { allergens: ["id", { allergens_id: [...ALLERGEN_FIELDS] }] },
  { dietary: ["id", { dietary_id: [...DIETARY_FIELDS] }] },
  { variants: [...VARIANT_FIELDS] },
  { translations: ["id", "languages_code", "title", "slug", "description", "price_label"] },
] as const;

const TREE_FIELDS = [
  "id",
  "status",
  "currency",
  "sort",
  {
    translations: ["id", "languages_code", "title", "slug", "summary"],
  },
  {
    sections: [
      "id",
      "status",
      "sort",
      { translations: ["id", "languages_code", "title", "slug", "description"] },
      {
        items: [
          "id",
          "status",
          "price",
          "image",
          "featured",
          "sort",
          { translations: ["id", "languages_code", "title", "slug", "description", "price_label"] },
          { allergens: ["id", { allergens_id: [...ALLERGEN_FIELDS] }] },
          { dietary: ["id", { dietary_id: [...DIETARY_FIELDS] }] },
          { variants: [...VARIANT_FIELDS] },
        ],
      },
    ],
  },
] as const;

/* ── presentational helpers ── */

export function menuItemImageUrl(item: MenuItem): string | null {
  const id = directusFileId(
    item.image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

/** Format a numeric amount with an ISO 4217 currency (ships to consumer repos). */
export function formatMenuMoney(
  amount: number,
  currency: string,
  locale?: string,
): string {
  const code = currency.trim().toUpperCase();
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
    }).format(amount);
  } catch {
    return `${amount} ${code}`;
  }
}

/** Resolve currency from an item’s expanded `section.menu` relation. */
export function menuCurrencyFromItem(item: MenuItem): string | null {
  const section = item.section;
  if (!section || typeof section !== "object") return null;
  const menu = section.menu;
  if (!menu || typeof menu !== "object") return null;
  return menu.currency?.trim() || null;
}

/**
 * Format price display for UI: variants win, else `price` / `price_label`.
 * Pass `currency` from the parent menu (or use `menuCurrencyFromItem`).
 * Plain `price_label` values (e.g. “Market”) are returned as-is.
 */
export function formatMenuItemPrice(
  item: MenuItem,
  options: FormatMenuItemPriceOptions = {},
): string | null {
  const currency =
    options.currency?.trim() || menuCurrencyFromItem(item) || null;
  const formatAmount = (n: number) =>
    currency ? formatMenuMoney(n, currency, options.locale) : String(n);

  const variants = item.variants ?? [];
  if (variants.length > 0) {
    return variants
      .map((v) => {
        if (v.price_label?.trim()) {
          return `${v.label} ${v.price_label.trim()}`;
        }
        if (v.price != null) {
          return `${v.label} ${formatAmount(v.price)}`;
        }
        return v.label;
      })
      .join(" · ");
  }
  if (item.price_label?.trim()) return item.price_label.trim();
  if (item.price != null) return formatAmount(item.price);
  return null;
}

/* ── queries ── */

export async function getMenus(
  options: GetMenusOptions = {},
): Promise<Menu[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.menus) {
    queryFailed(
      "collections.menus missing from lib/dkit/config — re-run `dkit add menu`",
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, requireLocaleTranslation(locale)] }
    : requireLocaleTranslation(locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.menus, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...MENU_LIST_FIELDS],
        sort: options.sort ?? ["sort"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as MenuRow[])
      .map((r) => flattenMenu(r, locale))
      .filter((m): m is Menu => m != null);
  } catch (err) {
    queryFailed(`getMenus failed (collection=${collections.menus})`, err);
    return [];
  }
}

export async function getMenuBySlug(
  slug: string,
  options: GetMenuBySlugOptions = {},
): Promise<Menu | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menus) return null;
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const bySlug = requireLocaleTranslationBySlug(locale, slug);
  const filter = status ? { _and: [status, bySlug] } : bySlug;
  try {
    const rows = await client.request(
      readItems(collections.menus, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...MENU_LIST_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuRow[])[0];
    return row ? flattenMenu(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuById(
  id: string,
  options: GetMenuBySlugOptions = {},
): Promise<Menu | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menus) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.menus, {
        filter: { _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)] },
        deep: translationsDeepFilter(locale),
        fields: [...MENU_LIST_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuRow[])[0];
    return row ? flattenMenu(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuById(${id}) failed`, err);
    return null;
  }
}

/** Full menu tree: sections → items → variants + tags. */
export async function getMenuTree(
  slugOrId: string,
  options: GetMenuTreeOptions = {},
): Promise<Menu | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menus) return null;
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slugOrId,
    );
  const idFilter = isUuid
    ? { id: { _eq: slugOrId } }
    : requireLocaleTranslationBySlug(locale, slugOrId);
  const and = [idFilter, requireLocaleTranslation(locale)];
  if (status) and.push(status);
  try {
    const rows = await client.request(
      readItems(collections.menus, {
        filter: { _and: and },
        fields: [...TREE_FIELDS],
        limit: 1,
        deep: {
          translations: { _filter: { languages_code: { _eq: locale } } },
          sections: {
            _filter: statusFilter("published") ?? undefined,
            _sort: ["sort"],
            translations: { _filter: { languages_code: { _eq: locale } } },
            items: {
              _filter: statusFilter("published") ?? undefined,
              _sort: ["sort"],
              translations: { _filter: { languages_code: { _eq: locale } } },
              variants: {
                _sort: ["sort"],
                translations: { _filter: { languages_code: { _eq: locale } } },
              },
              allergens: {
                allergens_id: {
                  translations: { _filter: { languages_code: { _eq: locale } } },
                },
              },
              dietary: {
                dietary_id: {
                  translations: { _filter: { languages_code: { _eq: locale } } },
                },
              },
            },
          },
        },
      }),
    );
    const row = (rows as MenuRow[])[0];
    return row ? flattenMenu(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuTree(${slugOrId}) failed`, err);
    return null;
  }
}

export async function getMenuSections(
  options: GetMenuSectionsOptions = {},
): Promise<MenuSection[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.menu_sections) {
    queryFailed(
      "collections.menu_sections missing from lib/dkit/config — re-run `dkit add menu`",
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [requireLocaleTranslation(locale)];
  if (status) and.push(status);
  if (options.menu) {
    and.push({ menu: requireLocaleTranslationBySlug(locale, options.menu) });
  }
  const filter = { _and: and };
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.menu_sections, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...SECTION_FIELDS],
        sort: options.sort ?? ["sort"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as MenuSectionRow[])
      .map((r) => flattenSection(r, locale))
      .filter((s): s is MenuSection => s != null);
  } catch (err) {
    queryFailed(
      `getMenuSections failed (collection=${collections.menu_sections})`,
      err,
    );
    return [];
  }
}

export async function getMenuSectionBySlug(
  slug: string,
  options: GetMenuSectionBySlugOptions = {},
): Promise<MenuSection | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menu_sections) return null;
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const bySlug = requireLocaleTranslationBySlug(locale, slug);
  const and: Record<string, unknown>[] = [bySlug];
  if (status) and.push(status);
  if (options.menu) {
    and.push({ menu: requireLocaleTranslationBySlug(locale, options.menu) });
  }
  try {
    const rows = await client.request(
      readItems(collections.menu_sections, {
        filter: { _and: and },
        deep: translationsDeepFilter(locale),
        fields: [...SECTION_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuSectionRow[])[0];
    return row ? flattenSection(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuSectionBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuSectionById(
  id: string,
  options: { locale?: string } = {},
): Promise<MenuSection | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menu_sections) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.menu_sections, {
        filter: { _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)] },
        deep: translationsDeepFilter(locale),
        fields: [...SECTION_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuSectionRow[])[0];
    return row ? flattenSection(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuSectionById(${id}) failed`, err);
    return null;
  }
}

export async function getMenuItems(
  options: GetMenuItemsOptions = {},
): Promise<MenuItem[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.menu_items) {
    queryFailed(
      "collections.menu_items missing from lib/dkit/config — re-run `dkit add menu`",
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [requireLocaleTranslation(locale)];
  if (status) and.push(status);
  if (options.menu) {
    and.push({
      section: { menu: requireLocaleTranslationBySlug(locale, options.menu) },
    });
  }
  if (options.section) {
    and.push({
      section: requireLocaleTranslationBySlug(locale, options.section),
    });
  }
  if (options.featured === true) and.push({ featured: { _eq: true } });
  if (options.featured === false) and.push({ featured: { _eq: false } });
  if (options.allergen) {
    and.push({
      allergens: { allergens_id: { slug: { _eq: options.allergen } } },
    });
  }
  if (options.dietary) {
    and.push({
      dietary: { dietary_id: { slug: { _eq: options.dietary } } },
    });
  }
  const filter = { _and: and };
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.menu_items, {
        filter,
        deep: {
          translations: { _filter: { languages_code: { _eq: locale } } },
          variants: {
            _sort: ["sort"],
            translations: { _filter: { languages_code: { _eq: locale } } },
          },
          allergens: {
            allergens_id: {
              translations: { _filter: { languages_code: { _eq: locale } } },
            },
          },
          dietary: {
            dietary_id: {
              translations: { _filter: { languages_code: { _eq: locale } } },
            },
          },
        },
        fields: [...ITEM_FIELDS],
        sort: options.sort ?? ["sort"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as MenuItemRow[])
      .map((r) => flattenItem(r, locale))
      .filter((i): i is MenuItem => i != null);
  } catch (err) {
    queryFailed(
      `getMenuItems failed (collection=${collections.menu_items})`,
      err,
    );
    return [];
  }
}

export async function getMenuItemBySlug(
  slug: string,
  options: GetMenuItemBySlugOptions = {},
): Promise<MenuItem | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menu_items) return null;
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const bySlug = requireLocaleTranslationBySlug(locale, slug);
  const filter = status ? { _and: [status, bySlug] } : bySlug;
  try {
    const rows = await client.request(
      readItems(collections.menu_items, {
        filter,
        deep: {
          translations: { _filter: { languages_code: { _eq: locale } } },
          variants: {
            _sort: ["sort"],
            translations: { _filter: { languages_code: { _eq: locale } } },
          },
          allergens: {
            allergens_id: {
              translations: { _filter: { languages_code: { _eq: locale } } },
            },
          },
          dietary: {
            dietary_id: {
              translations: { _filter: { languages_code: { _eq: locale } } },
            },
          },
        },
        fields: [...ITEM_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuItemRow[])[0];
    return row ? flattenItem(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuItemBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuItemById(
  id: string,
  options: GetMenuItemBySlugOptions = {},
): Promise<MenuItem | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menu_items) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.menu_items, {
        filter: { _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)] },
        deep: {
          translations: { _filter: { languages_code: { _eq: locale } } },
          variants: {
            _sort: ["sort"],
            translations: { _filter: { languages_code: { _eq: locale } } },
          },
          allergens: {
            allergens_id: {
              translations: { _filter: { languages_code: { _eq: locale } } },
            },
          },
          dietary: {
            dietary_id: {
              translations: { _filter: { languages_code: { _eq: locale } } },
            },
          },
        },
        fields: [...ITEM_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuItemRow[])[0];
    return row ? flattenItem(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuItemById(${id}) failed`, err);
    return null;
  }
}

export async function getMenuAllergens(
  options: GetMenuAllergensOptions = {},
): Promise<MenuAllergen[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.allergens) {
    queryFailed(
      "collections.allergens missing from lib/dkit/config — re-run `dkit add menu`",
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.allergens, {
        filter: requireLocaleTranslation(locale, ["title"]),
        deep: translationsDeepFilter(locale),
        fields: [...ALLERGEN_FIELDS],
        sort: options.sort ?? ["sort"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as MenuAllergenRow[])
      .map((r) => flattenAllergen(r, locale))
      .filter((a): a is MenuAllergen => a != null);
  } catch (err) {
    queryFailed(
      `getMenuAllergens failed (collection=${collections.allergens})`,
      err,
    );
    return [];
  }
}

export async function getMenuAllergenBySlug(
  slug: string,
  options: { locale?: string } = {},
): Promise<MenuAllergen | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.allergens) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.allergens, {
        filter: {
          _and: [
            { slug: { _eq: slug } },
            requireLocaleTranslation(locale, ["title"]),
          ],
        },
        deep: translationsDeepFilter(locale),
        fields: [...ALLERGEN_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuAllergenRow[])[0];
    return row ? flattenAllergen(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuAllergenBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuAllergenById(
  id: string,
  options: { locale?: string } = {},
): Promise<MenuAllergen | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.allergens) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.allergens, {
        filter: {
          _and: [
            { id: { _eq: id } },
            requireLocaleTranslation(locale, ["title"]),
          ],
        },
        deep: translationsDeepFilter(locale),
        fields: [...ALLERGEN_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuAllergenRow[])[0];
    return row ? flattenAllergen(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuAllergenById(${id}) failed`, err);
    return null;
  }
}

export async function getMenuDietary(
  options: GetMenuDietaryOptions = {},
): Promise<MenuDietary[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.dietary) {
    queryFailed(
      "collections.dietary missing from lib/dkit/config — re-run `dkit add menu`",
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.dietary, {
        filter: requireLocaleTranslation(locale, ["title"]),
        deep: translationsDeepFilter(locale),
        fields: [...DIETARY_FIELDS],
        sort: options.sort ?? ["sort"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as MenuDietaryRow[])
      .map((r) => flattenDietary(r, locale))
      .filter((d): d is MenuDietary => d != null);
  } catch (err) {
    queryFailed(
      `getMenuDietary failed (collection=${collections.dietary})`,
      err,
    );
    return [];
  }
}

export async function getMenuDietaryBySlug(
  slug: string,
  options: { locale?: string } = {},
): Promise<MenuDietary | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.dietary) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.dietary, {
        filter: {
          _and: [
            { slug: { _eq: slug } },
            requireLocaleTranslation(locale, ["title"]),
          ],
        },
        deep: translationsDeepFilter(locale),
        fields: [...DIETARY_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuDietaryRow[])[0];
    return row ? flattenDietary(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuDietaryBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuDietaryById(
  id: string,
  options: { locale?: string } = {},
): Promise<MenuDietary | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.dietary) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.dietary, {
        filter: {
          _and: [
            { id: { _eq: id } },
            requireLocaleTranslation(locale, ["title"]),
          ],
        },
        deep: translationsDeepFilter(locale),
        fields: [...DIETARY_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as MenuDietaryRow[])[0];
    return row ? flattenDietary(row, locale) : null;
  } catch (err) {
    queryFailed(`getMenuDietaryById(${id}) failed`, err);
    return null;
  }
}
