import {
  dkitQueryFailed,
  getDirectus,
  readItem,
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
  GetNavItemsOptions,
  GetNavMenuByKeyOptions,
  GetNavMenusOptions,
  NavItem,
  NavItemRow,
  NavMenu,
  NavMenuRow,
  NavMenuTree,
} from "./types.multilocale";

export type {
  GetNavItemsOptions,
  GetNavMenuByKeyOptions,
  GetNavMenusOptions,
  NavItem,
  NavItemRow,
  NavItemTranslation,
  NavMenu,
  NavMenuRow,
  NavMenuTranslation,
  NavMenuTree,
} from "./types.multilocale";

function flattenMenu(row: NavMenuRow, locale: string): NavMenu {
  return (
    withLocale(row, locale, (r, t) => ({
      id: r.id,
      status: r.status,
      name: t?.name ?? "",
      key: r.key,
      description: t?.description ?? null,
    })) ?? {
      id: row.id,
      status: row.status,
      name: "",
      key: row.key,
      description: null,
    }
  );
}

function flattenItem(row: NavItemRow, locale: string): NavItem | null {
  return withLocale(
    row,
    locale,
    (r, t) => {
      if (!t.label?.trim()) return null;
      let menu: NavItem["menu"] = null;
      if (typeof r.menu === "string") menu = r.menu;
      else if (r.menu && typeof r.menu === "object") {
        menu = {
          id: r.menu.id,
          status: r.menu.status,
          key: r.menu.key,
          name: "",
          description: null,
        };
      }
      let parent: NavItem["parent"] = null;
      if (typeof r.parent === "string") parent = r.parent;
      else if (r.parent && typeof r.parent === "object") {
        parent = { id: r.parent.id } as NavItem;
      }
      return {
        id: r.id,
        status: r.status,
        menu,
        parent,
        label: t.label,
        href: t.href ?? "#",
        open_in_new_tab: r.open_in_new_tab ?? null,
        sort: r.sort ?? null,
        children: undefined,
      };
    },
    { required: ["label"] },
  );
}

const MENU_FIELDS = [
  "id",
  "status",
  "key",
  { translations: ["id", "languages_code", "name", "description"] },
] as const;

const ITEM_FIELDS = [
  "id",
  "status",
  "open_in_new_tab",
  "sort",
  "parent",
  { menu: ["id", "key", "status"] },
  { translations: ["id", "languages_code", "label", "href"] },
] as const;

function parentId(item: NavItem): string | null {
  if (!item.parent) return null;
  if (typeof item.parent === "string") return item.parent;
  return item.parent.id ?? null;
}

function sortItems(a: NavItem, b: NavItem): number {
  return (a.sort ?? 0) - (b.sort ?? 0);
}

export function buildNavTree(items: NavItem[]): NavItem[] {
  const byId = new Map<string, NavItem>();
  for (const item of items) byId.set(item.id, { ...item, children: [] });
  const roots: NavItem[] = [];
  for (const item of byId.values()) {
    const pid = parentId(item);
    if (pid && byId.has(pid)) byId.get(pid)!.children!.push(item);
    else roots.push(item);
  }
  for (const node of byId.values()) node.children?.sort(sortItems);
  return roots.sort(sortItems);
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href) || href.startsWith("//");
}

export function navLinkProps(item: Pick<NavItem, "href" | "open_in_new_tab">): {
  href: string;
  target?: "_blank";
  rel?: string;
} {
  const external = isExternalHref(item.href) || Boolean(item.open_in_new_tab);
  return {
    href: item.href,
    ...(external
      ? { target: "_blank" as const, rel: "noopener noreferrer" }
      : {}),
  };
}

async function fetchNavDescendants(
  roots: NavItem[],
  status: ReturnType<typeof statusFilter<NavItemRow["status"]>>,
  locale: string,
): Promise<NavItem[]> {
  const client = getDirectus();
  if (!client || !collections.nav_items || roots.length === 0) return roots;
  const all = [...roots];
  let frontier = roots.map((i) => i.id);
  while (frontier.length > 0) {
    const kids = await client.request(
      readItems(collections.nav_items, {
        filter: status
          ? {
              _and: [
                status,
                { parent: { _in: frontier } },
                requireLocaleTranslation(locale, ["label"]),
              ],
            }
          : {
              _and: [
                { parent: { _in: frontier } },
                requireLocaleTranslation(locale, ["label"]),
              ],
            },
        deep: translationsDeepFilter(locale),
        fields: [...ITEM_FIELDS],
        sort: ["sort"],
        limit: -1,
      }),
    );
    if (!kids.length) break;
    const flat = (kids as NavItemRow[])
      .map((r) => flattenItem(r, locale))
      .filter((i): i is NavItem => i != null);
    all.push(...flat);
    frontier = flat.map((i) => i.id);
  }
  return all;
}

export async function getNavMenus(
  options: GetNavMenusOptions = {},
): Promise<NavMenu[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.nav_menus) {
    dkitQueryFailed(
      "collections.nav_menus missing — re-run `dkit add navigation`",
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.nav_menus, {
        filter: statusFilter(options.status),
        deep: translationsDeepFilter(locale),
        fields: [...MENU_FIELDS],
        sort: options.sort ?? ["key"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as NavMenuRow[]).map((r) => flattenMenu(r, locale));
  } catch (err) {
    dkitQueryFailed(`getNavMenus failed`, err);
    return [];
  }
}

export async function getNavMenuById(
  id: string,
  options: { locale?: string } = {},
): Promise<NavMenu | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.nav_menus) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.nav_menus, id, {
        deep: translationsDeepFilter(locale),
        fields: [...MENU_FIELDS],
      }),
    );
    return row ? flattenMenu(row as NavMenuRow, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getNavMenuById(${id}) failed`, err);
    return null;
  }
}

export async function getNavMenuByKey(
  key: string,
  options: GetNavMenuByKeyOptions = {},
): Promise<NavMenuTree | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.nav_menus || !collections.nav_items) {
    dkitQueryFailed("collections.nav_menus / nav_items missing");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  try {
    const menus = await client.request(
      readItems(collections.nav_menus, {
        filter: status
          ? { _and: [status, { key: { _eq: key } }] }
          : { key: { _eq: key } },
        deep: translationsDeepFilter(locale),
        fields: [...MENU_FIELDS],
        limit: 1,
      }),
    );
    const menu = (menus as NavMenuRow[])[0];
    if (!menu) return null;
    const fm = flattenMenu(menu, locale);
    const roots = await client.request(
      readItems(collections.nav_items, {
        filter: status
          ? {
              _and: [
                status,
                { menu: { _eq: fm.id } },
                { parent: { _null: true } },
                requireLocaleTranslation(locale, ["label"]),
              ],
            }
          : {
              _and: [
                { menu: { _eq: fm.id } },
                { parent: { _null: true } },
                requireLocaleTranslation(locale, ["label"]),
              ],
            },
        deep: translationsDeepFilter(locale),
        fields: [...ITEM_FIELDS],
        sort: ["sort"],
        limit: -1,
      }),
    );
    const flatRoots = (roots as NavItemRow[])
      .map((r) => flattenItem(r, locale))
      .filter((i): i is NavItem => i != null);
    const items = await fetchNavDescendants(flatRoots, status, locale);
    return { id: fm.id, key: fm.key, name: fm.name, items: buildNavTree(items) };
  } catch (err) {
    dkitQueryFailed(`getNavMenuByKey(${key}) failed`, err);
    return null;
  }
}

export async function getNavItems(
  key: string,
  options: GetNavItemsOptions = {},
): Promise<NavItem[]> {
  const tree = await getNavMenuByKey(key, {
    status: options.status,
    locale: options.locale,
  });
  if (!tree) return [];
  if (options.tree === false) {
    const flat: NavItem[] = [];
    const walk = (nodes: NavItem[]) => {
      for (const n of nodes) {
        flat.push(n);
        if (n.children?.length) walk(n.children);
      }
    };
    walk(tree.items);
    return flat;
  }
  return tree.items;
}
