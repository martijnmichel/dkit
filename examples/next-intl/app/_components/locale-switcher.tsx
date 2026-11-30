"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

const LABELS: Record<AppLocale, string> = {
  "en-US": "EN",
  "nl-NL": "NL",
};

export function LocaleSwitcher() {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="flex items-center gap-1 rounded-full border border-[color:var(--color-line)] p-0.5 text-xs">
      {routing.locales.map((code) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            className={
              active
                ? "rounded-full bg-[color:var(--color-ink)] px-2.5 py-1 font-medium text-[color:var(--color-paper)]"
                : "rounded-full px-2.5 py-1 text-[color:var(--color-ink-muted)] transition hover:text-[color:var(--color-ink)]"
            }
            onClick={() => {
              if (!active) router.replace(pathname, { locale: code });
            }}
          >
            {LABELS[code]}
          </button>
        );
      })}
    </div>
  );
}
