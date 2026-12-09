type SortField<T extends string> = T | `-${T}`;

export type NavMenuTranslation = {
  id: number;
  nav_menus_id?: string;
  languages_code?: string | { code?: string };
  name: string;
  description?: string | null;
};

export type NavItemTranslation = {
  id: number;
  nav_items_id?: string;
  languages_code?: string | { code?: string };
  label: string;
  href: string;
};

export type NavMenuRow = {
  id: string;
  status: "published" | "draft" | "archived";
  key: string;
  translations?: NavMenuTranslation[] | null;
};

export type NavItemRow = {
  id: string;
  status: "published" | "draft" | "archived";
  menu?: string | NavMenuRow | null;
  parent?: string | NavItemRow | null;
  open_in_new_tab?: boolean | null;
  sort?: number | null;
  children?: NavItemRow[];
  translations?: NavItemTranslation[] | null;
};

export type NavMenu = {
  id: string;
  status: "published" | "draft" | "archived";
  name: string;
  key: string;
  description?: string | null;
};

export type NavItem = {
  id: string;
  status: "published" | "draft" | "archived";
  menu?: string | NavMenu | null;
  parent?: string | NavItem | null;
  label: string;
  href: string;
  open_in_new_tab?: boolean | null;
  sort?: number | null;
  children?: NavItem[];
};

export type NavMenuTree = {
  id: string;
  key: string;
  name: string;
  items: NavItem[];
};

export type GetNavMenusOptions = {
  status?: NavMenu["status"] | null;
  limit?: number;
  sort?: Array<SortField<"key" | "id" | "status">>;
  locale?: string;
};

export type GetNavMenuByKeyOptions = {
  status?: NavMenu["status"] | null;
  locale?: string;
};

export type GetNavItemsOptions = {
  status?: NavItem["status"] | null;
  tree?: boolean;
  locale?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  nav_menus: NavMenuRow[];
  nav_items: NavItemRow[];
  nav_menus_translations: NavMenuTranslation[];
  nav_items_translations: NavItemTranslation[];
};
