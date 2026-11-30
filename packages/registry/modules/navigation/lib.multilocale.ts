import {
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";
import type {
  GetNavItemsOptions,
  GetNavMenuByKeyOptions,
  GetNavMenusOptions,
  NavItem,
  NavItemTranslation,
  NavMenu,
  NavMenuTranslation,
  NavMenuTree,
} from "./types";

export type {
  GetNavItemsOptions,
  GetNavMenuByKeyOptions,
  GetNavMenusOptions,
  NavItem,
  NavItemTranslation,
  NavMenu,
  NavMenuTranslation,
  NavMenuTree,
} from "./types";

function pickTranslation<T extends { languages_code?: string | { code?: string } }>(
  rows: T[] | null | undefined, locale: string,
): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return rows.find((r) => { const c = typeof r.languages_code === "string" ? r.languages_code : r.languages_code?.code; return c === locale; }) ?? rows[0];
}

async function resolveLocale(explicit?: string | null): Promise<string> {
  if (explicit) return explicit;
  try { const r = await getRequestLocale(); if (r) return r; } catch {}
  return defaultLocale;
}

function flattenMenu(row: Record<string, unknown>, locale: string): NavMenu {
  const trans = pickTranslation(row.translations as NavMenuTranslation[] | undefined, locale);
  return {
    id: row.id as string,
    status: row.status as NavMenu["status"],
    name: trans?.name ?? "",
    key: row.key as string,
    description: trans?.description ?? null,
  };
}

function flattenItem(row: Record<string, unknown>, locale: string): NavItem {
  const trans = pickTranslation(row.translations as NavItemTranslation[] | undefined, locale);
  return {
    id: row.id as string,
    status: row.status as NavItem["status"],
    menu: row.menu as NavItem["menu"],
    parent: row.parent as NavItem["parent"],
    label: trans?.label ?? "",
    href: trans?.href ?? "#",
    open_in_new_tab: (row.open_in_new_tab as boolean | null) ?? null,
    sort: (row.sort as number | null) ?? null,
    children: row.children as NavItem[] | undefined,
  };
}

const MENU_FIELDS = [
  "id", "status", "key",
  { translations: ["id", "languages_code", "name", "description"] },
] as const;

const ITEM_FIELDS = [
  "id", "status", "open_in_new_tab", "sort", "parent",
  { menu: ["id", "key", "status"] },
  { translations: ["id", "languages_code", "label", "href"] },
] as const;

function statusFilter(s: string | null | undefined) { if (s === null) return undefined; return { status: { _eq: s ?? "published" } }; }
function queryLimit(l: number | undefined) { return typeof l === "number" && Number.isFinite(l) ? l : undefined; }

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
  href: string; target?: "_blank"; rel?: string;
} {
  const external = isExternalHref(item.href) || Boolean(item.open_in_new_tab);
  return { href: item.href, ...(external ? { target: "_blank" as const, rel: "noopener noreferrer" } : {}) };
}

async function fetchNavDescendants(
  roots: NavItem[], status: Record<string, unknown> | undefined, locale: string,
): Promise<NavItem[]> {
  const client = getDirectus();
  if (!client || !collections.nav_items || roots.length === 0) return roots;
  const all = [...roots];
  let frontier = roots.map((i) => i.id);
  while (frontier.length > 0) {
    const childAnd: Record<string, unknown>[] = [{ parent: { _in: frontier } }];
    if (status) childAnd.unshift(status);
    const kids = await client.request(readItems(collections.nav_items, {
      filter: { _and: childAnd }, fields: [...ITEM_FIELDS], sort: ["sort"], limit: -1,
    }));
    if (!kids.length) break;
    const flat = (kids as Record<string, unknown>[]).map((r) => flattenItem(r, locale));
    all.push(...flat);
    frontier = flat.map((i) => i.id);
  }
  return all;
}

export async function getNavMenus(options: GetNavMenusOptions = {}): Promise<NavMenu[]> {
  const client = getDirectus(); if (!client) return [];
  if (!collections.nav_menus) { dkitQueryFailed('collections.nav_menus missing — re-run `dkit add navigation`'); return []; }
  const locale = await resolveLocale(options.locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(readItems(collections.nav_menus, {
      filter: statusFilter(options.status),
      deep: { translations: { _filter: { languages_code: { _eq: locale } } } } as Record<string, unknown>,
      fields: [...MENU_FIELDS], sort: options.sort ?? ["name"],
      ...(limit !== undefined ? { limit } : {}),
    }));
    return (rows as Record<string, unknown>[]).map((r) => flattenMenu(r, locale));
  } catch (err) { dkitQueryFailed(`getNavMenus failed`, err); return []; }
}

export async function getNavMenuById(id: string, options: { locale?: string } = {}): Promise<NavMenu | null> {
  const client = getDirectus(); if (!client) return null; if (!collections.nav_menus) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(readItem(collections.nav_menus, id, { fields: [...MENU_FIELDS] }));
    return row ? flattenMenu(row as Record<string, unknown>, locale) : null;
  } catch (err) { dkitQueryFailed(`getNavMenuById(${id}) failed`, err); return null; }
}

export async function getNavMenuByKey(key: string, options: GetNavMenuByKeyOptions = {}): Promise<NavMenuTree | null> {
  const client = getDirectus(); if (!client) return null;
  if (!collections.nav_menus || !collections.nav_items) { dkitQueryFailed("collections.nav_menus / nav_items missing"); return null; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const menuAnd: Record<string, unknown>[] = [{ key: { _eq: key } }];
  if (status) menuAnd.unshift(status);
  try {
    const menus = await client.request(readItems(collections.nav_menus, { filter: { _and: menuAnd }, fields: [...MENU_FIELDS], limit: 1 }));
    const menu = (menus as Record<string, unknown>[])[0];
    if (!menu) return null;
    const fm = flattenMenu(menu, locale);
    const rootAnd: Record<string, unknown>[] = [{ menu: { _eq: fm.id } }, { parent: { _null: true } }];
    if (status) rootAnd.unshift(status);
    const roots = await client.request(readItems(collections.nav_items, { filter: { _and: rootAnd }, fields: [...ITEM_FIELDS], sort: ["sort"], limit: -1 }));
    const flatRoots = (roots as Record<string, unknown>[]).map((r) => flattenItem(r, locale));
    const items = await fetchNavDescendants(flatRoots, status, locale);
    return { id: fm.id, key: fm.key, name: fm.name, items: buildNavTree(items) };
  } catch (err) { dkitQueryFailed(`getNavMenuByKey(${key}) failed`, err); return null; }
}

export async function getNavItems(key: string, options: GetNavItemsOptions = {}): Promise<NavItem[]> {
  const tree = await getNavMenuByKey(key, { status: options.status, locale: options.locale });
  if (!tree) return [];
  if (options.tree === false) {
    const flat: NavItem[] = [];
    const walk = (nodes: NavItem[]) => { for (const n of nodes) { flat.push(n); if (n.children?.length) walk(n.children); } };
    walk(tree.items);
    return flat;
  }
  return tree.items;
}
