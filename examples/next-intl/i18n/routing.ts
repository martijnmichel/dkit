import { defineRouting } from "next-intl/routing";

/** Locales match Directus `languages.code` (en-US, nl-NL). */
export const routing = defineRouting({
  locales: ["en-US", "nl-NL"],
  defaultLocale: "en-US",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];
