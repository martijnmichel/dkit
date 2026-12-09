type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

/* ── Translation row types ── */

export type MenuTranslation = {
  id: number;
  menus_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  summary?: string | null;
};

export type MenuSectionTranslation = {
  id: number;
  menu_sections_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  description?: string | null;
};

export type MenuItemTranslation = {
  id: number;
  menu_items_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  description?: string | null;
  price_label?: string | null;
};

export type MenuItemVariantTranslation = {
  id: number;
  menu_item_variants_id?: string;
  languages_code?: string | { code?: string };
  label: string;
  price_label?: string | null;
};

export type AllergenTranslation = {
  id: number;
  allergens_id?: string;
  languages_code?: string | { code?: string };
  title: string;
};

export type DietaryTranslation = {
  id: number;
  dietary_id?: string;
  languages_code?: string | { code?: string };
  title: string;
};

/* ── Wire types (Directus response shapes with translations[]) ── */

export type MenuAllergenRow = {
  id: string;
  slug: string;
  code?: string | null;
  sort?: number | null;
  translations?: AllergenTranslation[] | null;
};

export type MenuDietaryRow = {
  id: string;
  slug: string;
  sort?: number | null;
  translations?: DietaryTranslation[] | null;
};

export type MenuItemVariantRow = {
  id: string;
  price?: number | null;
  sort?: number | null;
  translations?: MenuItemVariantTranslation[] | null;
};

/** M2M junction (Directus `menu_items_allergens`). */
export type MenuItemsAllergensRow = {
  id: number;
  menu_items_id: string | MenuItemRow;
  allergens_id: string | MenuAllergenRow;
};

/** M2M junction (Directus `menu_items_dietary`). */
export type MenuItemsDietaryRow = {
  id: number;
  menu_items_id: string | MenuItemRow;
  dietary_id: string | MenuDietaryRow;
};

/** Wire shape for `menu_items` before flatten. */
export type MenuItemRow = {
  id: string;
  status: "published" | "draft" | "archived";
  price?: number | null;
  image?: string | DirectusFileRef | null;
  featured?: boolean | null;
  sort?: number | null;
  section?: string | MenuSectionRow | null;
  allergens?: MenuItemsAllergensRow[] | null;
  dietary?: MenuItemsDietaryRow[] | null;
  variants?: MenuItemVariantRow[] | null;
  translations?: MenuItemTranslation[] | null;
};

export type MenuSectionRow = {
  id: string;
  status: "published" | "draft" | "archived";
  sort?: number | null;
  menu?: string | MenuRow | null;
  items?: MenuItemRow[] | null;
  translations?: MenuSectionTranslation[] | null;
};

export type MenuRow = {
  id: string;
  status: "published" | "draft" | "archived";
  /** ISO 4217 currency code (e.g. EUR). */
  currency: string;
  sort?: number | null;
  sections?: MenuSectionRow[] | null;
  translations?: MenuTranslation[] | null;
};

/* ── Public API types (flat — UI sees the same shape as base types.ts) ── */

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

/* ── Options types ── */

export type GetMenusOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: Menu["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "status">>;
  locale?: string;
};

export type GetMenuBySlugOptions = {
  status?: Menu["status"] | null;
  locale?: string;
};

export type GetMenuSectionsOptions = {
  status?: MenuSection["status"] | null;
  limit?: number;
  /** Filter by parent menu slug. */
  menu?: string;
  sort?: Array<SortField<"sort" | "id" | "status">>;
  locale?: string;
};

export type GetMenuSectionBySlugOptions = {
  status?: MenuSection["status"] | null;
  menu?: string;
  locale?: string;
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
  sort?: Array<SortField<"sort" | "id" | "status">>;
  locale?: string;
};

export type GetMenuItemBySlugOptions = {
  status?: MenuItem["status"] | null;
  locale?: string;
};

export type GetMenuAllergensOptions = {
  limit?: number;
  sort?: Array<SortField<"sort" | "id">>;
  locale?: string;
};

export type GetMenuDietaryOptions = {
  limit?: number;
  sort?: Array<SortField<"sort" | "id">>;
  locale?: string;
};

export type GetMenuTreeOptions = {
  status?: Menu["status"] | null;
  locale?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  menus: MenuRow[];
  menu_sections: MenuSectionRow[];
  menu_items: MenuItemRow[];
  menu_item_variants: MenuItemVariantRow[];
  allergens: MenuAllergenRow[];
  dietary: MenuDietaryRow[];
  menu_items_allergens: MenuItemsAllergensRow[];
  menu_items_dietary: MenuItemsDietaryRow[];
  menus_translations: MenuTranslation[];
  menu_sections_translations: MenuSectionTranslation[];
  menu_items_translations: MenuItemTranslation[];
  menu_item_variants_translations: MenuItemVariantTranslation[];
  allergens_translations: AllergenTranslation[];
  dietary_translations: DietaryTranslation[];
};
