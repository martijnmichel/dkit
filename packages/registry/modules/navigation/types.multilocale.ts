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
  status?: string | null;
  limit?: number;
  sort?: string[];
  locale?: string;
};

export type GetNavMenuByKeyOptions = {
  status?: string | null;
  locale?: string;
};

export type GetNavItemsOptions = {
  status?: string | null;
  tree?: boolean;
  locale?: string;
};
