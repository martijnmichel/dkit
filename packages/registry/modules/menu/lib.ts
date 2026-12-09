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
  MenuDietary,
  MenuItem,
  MenuItemRow,
  FormatMenuItemPriceOptions,
  MenuItemVariant,
  MenuRow,
  MenuSection,
  MenuSectionRow,
} from "./types";

export type {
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
  MenuDietary,
  MenuItem,
  MenuItemVariant,
  MenuSection,
} from "./types";

const ALLERGEN_FIELDS = ["id", "title", "slug", "code", "sort"] as const;
const DIETARY_FIELDS = ["id", "title", "slug", "sort"] as const;
const VARIANT_FIELDS = ["id", "label", "price", "price_label", "sort"] as const;

const MENU_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "currency",
  "summary",
  "sort",
] as const;

const SECTION_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "description",
  "sort",
  { menu: ["id", "title", "slug", "currency"] },
] as const;

const ITEM_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "description",
  "price",
  "price_label",
  "image",
  "featured",
  "sort",
  {
    section: [
      "id",
      "title",
      "slug",
      { menu: ["id", "title", "slug", "currency"] },
    ],
  },
  { allergens: ["id", { allergens_id: [...ALLERGEN_FIELDS] }] },
  { dietary: ["id", { dietary_id: [...DIETARY_FIELDS] }] },
  { variants: [...VARIANT_FIELDS] },
] as const;

const TREE_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "currency",
  "summary",
  "sort",
  {
    sections: [
      "id",
      "status",
      "title",
      "slug",
      "description",
      "sort",
      {
        items: [
          "id",
          "status",
          "title",
          "slug",
          "description",
          "price",
          "price_label",
          "image",
          "featured",
          "sort",
          { allergens: ["id", { allergens_id: [...ALLERGEN_FIELDS] }] },
          { dietary: ["id", { dietary_id: [...DIETARY_FIELDS] }] },
          { variants: [...VARIANT_FIELDS] },
        ],
      },
    ],
  },
] as const;

function flattenAllergens(
  rows: MenuItemRow["allergens"],
): MenuAllergen[] {
  const out: MenuAllergen[] = [];
  if (!Array.isArray(rows)) return out;
  for (const row of rows) {
    const related = row.allergens_id;
    if (related && typeof related === "object" && "id" in related) {
      out.push(related);
    }
  }
  return out;
}

function flattenDietary(rows: MenuItemRow["dietary"]): MenuDietary[] {
  const out: MenuDietary[] = [];
  if (!Array.isArray(rows)) return out;
  for (const row of rows) {
    const related = row.dietary_id;
    if (related && typeof related === "object" && "id" in related) {
      out.push(related);
    }
  }
  return out;
}

function mapVariants(
  rows: MenuItemRow["variants"] | null | undefined,
): MenuItemVariant[] {
  if (!Array.isArray(rows)) return [];
  return [...rows].sort(
    (a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.label.localeCompare(b.label),
  );
}

function mapItem(row: MenuItemRow): MenuItem {
  return {
    ...row,
    allergens: flattenAllergens(row.allergens),
    dietary: flattenDietary(row.dietary),
    variants: mapVariants(row.variants),
  } as MenuItem;
}

function mapSection(row: MenuSectionRow): MenuSection {
  const items = Array.isArray(row.items)
    ? row.items
        .filter((item) => item.status === "published" || !item.status)
        .map(mapItem)
        .sort(
          (a, b) =>
            (a.sort ?? 0) - (b.sort ?? 0) || a.title.localeCompare(b.title),
        )
    : row.items === null
      ? null
      : undefined;
  return { ...row, items } as MenuSection;
}

function mapMenu(row: MenuRow): Menu {
  const sections = Array.isArray(row.sections)
    ? row.sections
        .filter((section) => section.status === "published" || !section.status)
        .map(mapSection)
        .sort(
          (a, b) =>
            (a.sort ?? 0) - (b.sort ?? 0) || a.title.localeCompare(b.title),
        )
    : row.sections === null
      ? null
      : undefined;
  return { ...row, sections } as Menu;
}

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
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.menus, {
        filter: status,
        fields: [...MENU_FIELDS],
        sort: options.sort ?? ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return rows as Menu[];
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
  const status = statusFilter(options.status);
  const bySlug = { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.menus, {
        filter: status ? { _and: [status, bySlug] } : bySlug,
        fields: [...MENU_FIELDS],
        limit: 1,
      }),
    );
    return (rows[0] as Menu | undefined) ?? null;
  } catch (err) {
    queryFailed(`getMenuBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuById(id: string): Promise<Menu | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menus) return null;
  try {
    return (await client.request(
      readItem(collections.menus, id, { fields: [...MENU_FIELDS] }),
    )) as Menu;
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
  const status = statusFilter(options.status);
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slugOrId,
    );
  const idOrSlug = isUuid
    ? { id: { _eq: slugOrId } }
    : { slug: { _eq: slugOrId } };
  try {
    const rows = await client.request(
      readItems(collections.menus, {
        filter: status ? { _and: [status, idOrSlug] } : idOrSlug,
        fields: [...TREE_FIELDS],
        limit: 1,
        deep: {
          sections: {
            _filter: statusFilter("published") ?? undefined,
            _sort: ["sort", "title"],
            items: {
              _filter: statusFilter("published") ?? undefined,
              _sort: ["sort", "title"],
              variants: { _sort: ["sort"] },
            },
          },
        },
      }),
    );
    const row = rows[0] as MenuRow | undefined;
    return row ? mapMenu(row) : null;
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
  const status = statusFilter(options.status);
  const and: object[] = [];
  if (status) and.push(status);
  if (options.menu) and.push({ menu: { slug: { _eq: options.menu } } });
  const filter = and.length ? { _and: and } : undefined;
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.menu_sections, {
        filter: filter as never,
        fields: [...SECTION_FIELDS],
        sort: options.sort ?? ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return rows as MenuSection[];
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
  const status = statusFilter(options.status);
  const and: object[] = [{ slug: { _eq: slug } }];
  if (status) and.push(status);
  if (options.menu) and.push({ menu: { slug: { _eq: options.menu } } });
  try {
    const rows = await client.request(
      readItems(collections.menu_sections, {
        filter: { _and: and } as never,
        fields: [...SECTION_FIELDS],
        limit: 1,
      }),
    );
    return (rows[0] as MenuSection | undefined) ?? null;
  } catch (err) {
    queryFailed(`getMenuSectionBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuSectionById(
  id: string,
): Promise<MenuSection | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menu_sections) return null;
  try {
    return (await client.request(
      readItem(collections.menu_sections, id, {
        fields: [...SECTION_FIELDS],
      }),
    )) as MenuSection;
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
  const status = statusFilter(options.status);
  const and: object[] = [];
  if (status) and.push(status);
  if (options.menu) {
    and.push({ section: { menu: { slug: { _eq: options.menu } } } });
  }
  if (options.section) {
    and.push({ section: { slug: { _eq: options.section } } });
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
  const filter = and.length ? { _and: and } : undefined;
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.menu_items, {
        filter: filter as never,
        fields: [...ITEM_FIELDS],
        sort: options.sort ?? ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
        deep: { variants: { _sort: ["sort"] } },
      }),
    );
    return (rows as MenuItemRow[]).map(mapItem);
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
  const status = statusFilter(options.status);
  const bySlug = { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.menu_items, {
        filter: status ? { _and: [status, bySlug] } : bySlug,
        fields: [...ITEM_FIELDS],
        limit: 1,
        deep: { variants: { _sort: ["sort"] } },
      }),
    );
    const row = rows[0] as MenuItemRow | undefined;
    return row ? mapItem(row) : null;
  } catch (err) {
    queryFailed(`getMenuItemBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuItemById(id: string): Promise<MenuItem | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.menu_items) return null;
  try {
    const row = (await client.request(
      readItem(collections.menu_items, id, {
        fields: [...ITEM_FIELDS],
        deep: { variants: { _sort: ["sort"] } },
      }),
    )) as MenuItemRow;
    return mapItem(row);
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
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.allergens, {
        fields: [...ALLERGEN_FIELDS],
        sort: options.sort ?? ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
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
): Promise<MenuAllergen | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.allergens) return null;
  try {
    const rows = await client.request(
      readItems(collections.allergens, {
        filter: { slug: { _eq: slug } },
        fields: [...ALLERGEN_FIELDS],
        limit: 1,
      }),
    );
    return (rows[0] as MenuAllergen | undefined) ?? null;
  } catch (err) {
    queryFailed(`getMenuAllergenBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuAllergenById(
  id: string,
): Promise<MenuAllergen | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.allergens) return null;
  try {
    return await client.request(
      readItem(collections.allergens, id, { fields: [...ALLERGEN_FIELDS] }),
    );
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
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.dietary, {
        fields: [...DIETARY_FIELDS],
        sort: options.sort ?? ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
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
): Promise<MenuDietary | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.dietary) return null;
  try {
    const rows = await client.request(
      readItems(collections.dietary, {
        filter: { slug: { _eq: slug } },
        fields: [...DIETARY_FIELDS],
        limit: 1,
      }),
    );
    return (rows[0] as MenuDietary | undefined) ?? null;
  } catch (err) {
    queryFailed(`getMenuDietaryBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getMenuDietaryById(
  id: string,
): Promise<MenuDietary | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.dietary) return null;
  try {
    return await client.request(
      readItem(collections.dietary, id, { fields: [...DIETARY_FIELDS] }),
    );
  } catch (err) {
    queryFailed(`getMenuDietaryById(${id}) failed`, err);
    return null;
  }
}
