"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Compact locale select for next-intl (shared; installed when multilocales is on). */
export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  if (routing.locales.length <= 1) return null;

  return (
    <select
      aria-label="Language"
      className="dkit-locale-switcher"
      value={locale}
      onChange={(event) => {
        router.replace(pathname, { locale: event.target.value });
      }}
    >
      {routing.locales.map((code) => (
        <option key={code} value={code}>
          {code}
        </option>
      ))}
    </select>
  );
}
