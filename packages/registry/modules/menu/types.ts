type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

export type MenuAllergen = {
  id: string;
  title: string;
  slug: string;
  code?: string | null;
  sort?: number | null;
};

export type MenuDietary = {
  id: string;
  title: string;
  slug: string;
  sort?: number | null;
};

export type MenuItemVariant = {
  id: string;
  label: string;
  price?: number | null;
  price_label?: string | null;
  sort?: number | null;
};

/** M2M junction (Directus `menu_items_allergens`). */
export type MenuItemsAllergensRow = {
  id: number;
  menu_items_id: string | MenuItemRow;
  allergens_id: string | MenuAllergen;
};

/** M2M junction (Directus `menu_items_dietary`). */
export type MenuItemsDietaryRow = {
  id: number;
  menu_items_id: string | MenuItemRow;
  dietary_id: string | MenuDietary;
};

/** Wire shape for `menu_items` before M2M flatten. */
export type MenuItemRow = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  description?: string | null;
  price?: number | null;
  price_label?: string | null;
  image?: string | DirectusFileRef | null;
  featured?: boolean | null;
  sort?: number | null;
  section?: string | MenuSectionRow | null;
  allergens?: MenuItemsAllergensRow[] | null;
  dietary?: MenuItemsDietaryRow[] | null;
  variants?: MenuItemVariant[] | null;
};

/** Public menu item — allergens/dietary flattened for UI. */
export type MenuItem = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  description?: string | null;
  price?: number | null;
  price_label?: string | null;
  image?: string | DirectusFileRef | null;
  featured?: boolean | null;
  sort?: number | null;
  section?: string | MenuSection | null;
  allergens?: MenuAllergen[] | null;
  dietary?: MenuDietary[] | null;
  variants?: MenuItemVariant[] | null;
};

export type MenuSectionRow = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  description?: string | null;
  sort?: number | null;
  menu?: string | MenuRow | null;
  items?: MenuItemRow[] | null;
};

export type MenuSection = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  description?: string | null;
  sort?: number | null;
  menu?: string | Menu | null;
  items?: MenuItem[] | null;
};

export type MenuRow = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  /** ISO 4217 currency code (e.g. EUR). */
  currency: string;
  summary?: string | null;
  sort?: number | null;
  sections?: MenuSectionRow[] | null;
};

export type Menu = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  /** ISO 4217 currency code (e.g. EUR). */
  currency: string;
  summary?: string | null;
  sort?: number | null;
  sections?: MenuSection[] | null;
};

export type FormatMenuItemPriceOptions = {
  /** ISO 4217 code from the parent menu. */
  currency?: string | null;
  /** BCP 47 locale for `Intl.NumberFormat` (defaults to runtime locale). */
  locale?: string;
};

export type GetMenusOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: Menu["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "status" | "title">>;
};

export type GetMenuBySlugOptions = {
  status?: Menu["status"] | null;
};

export type GetMenuSectionsOptions = {
  status?: MenuSection["status"] | null;
  limit?: number;
  /** Filter by parent menu slug. */
  menu?: string;
  sort?: Array<SortField<"sort" | "id" | "status" | "title">>;
};

export type GetMenuSectionBySlugOptions = {
  status?: MenuSection["status"] | null;
  menu?: string;
};

export type GetMenuItemsOptions = {
  status?: MenuItem["status"] | null;
  limit?: number;
  /** Filter by menu slug. */
  menu?: string;
  /** Filter by section slug. */
  section?: string;
  featured?: boolean;
  /** Filter by allergen slug. */
  allergen?: string;
  /** Filter by dietary slug. */
  dietary?: string;
  sort?: Array<SortField<"sort" | "id" | "status" | "title">>;
};

export type GetMenuItemBySlugOptions = {
  status?: MenuItem["status"] | null;
};

export type GetMenuAllergensOptions = {
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "title">>;
};

export type GetMenuDietaryOptions = {
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "title">>;
};

export type GetMenuTreeOptions = {
  status?: Menu["status"] | null;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  menus: MenuRow[];
  menu_sections: MenuSectionRow[];
  menu_items: MenuItemRow[];
  menu_item_variants: MenuItemVariant[];
  allergens: MenuAllergen[];
  dietary: MenuDietary[];
  menu_items_allergens: MenuItemsAllergensRow[];
  menu_items_dietary: MenuItemsDietaryRow[];
};
