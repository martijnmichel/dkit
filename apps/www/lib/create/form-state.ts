import {
  coerceChartColorForBase,
  coerceFontForInit,
  coerceMenuColorForInit,
  coerceThemeForBase,
} from "./coerce-init-params";
import {
  DEFAULT_CREATE_THEME,
  type CreateThemeState,
} from "./themes";

export const CREATE_FORM_STORAGE_KEY = "dkit:create:form";

export type CreateFormState = {
  recipeId: string;
  projectName: string;
  /** dkit premium license (recipe-restaurant, etc.) */
  licenseKey: string;
  /** Directus 12+ license when Core collection limit is too low */
  directusLicenseKey: string;
  adminEmail: string;
  multilocales: boolean;
  theme: CreateThemeState;
};

export const DEFAULT_CREATE_FORM: CreateFormState = {
  recipeId: "blog",
  projectName: "",
  licenseKey: "",
  directusLicenseKey: "",
  adminEmail: "",
  multilocales: false,
  theme: { ...DEFAULT_CREATE_THEME },
};

export function readCreateForm(): CreateFormState {
  if (typeof window === "undefined") return structuredClone(DEFAULT_CREATE_FORM);
  try {
    const raw = sessionStorage.getItem(CREATE_FORM_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_CREATE_FORM);
    const parsed = JSON.parse(raw) as Partial<CreateFormState> & {
      themeId?: string;
      railwayToken?: string;
    };
    const theme = {
      ...DEFAULT_CREATE_THEME,
      ...(parsed.theme ?? {}),
    };
    // Migrate old themeId → style if present
    if (!parsed.theme && parsed.themeId) {
      theme.style = parsed.themeId;
    }
    // Heal enums that 400 ui.shadcn.com/init (e.g. font=inherit, bad menu)
    theme.theme = coerceThemeForBase(theme.baseColor, theme.theme);
    theme.chartColor = coerceChartColorForBase(
      theme.baseColor,
      theme.theme,
      theme.chartColor,
    );
    theme.font = coerceFontForInit(theme.font);
    theme.menuColor = coerceMenuColorForInit(theme.menuColor);
    return {
      ...DEFAULT_CREATE_FORM,
      recipeId: parsed.recipeId ?? DEFAULT_CREATE_FORM.recipeId,
      projectName: parsed.projectName ?? "",
      licenseKey: parsed.licenseKey ?? "",
      directusLicenseKey: parsed.directusLicenseKey ?? "",
      adminEmail: parsed.adminEmail ?? "",
      multilocales: Boolean(parsed.multilocales),
      theme,
    };
  } catch {
    return structuredClone(DEFAULT_CREATE_FORM);
  }
}

export function writeCreateForm(state: CreateFormState): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(CREATE_FORM_STORAGE_KEY, JSON.stringify(state));
}
