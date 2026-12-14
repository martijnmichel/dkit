import type { ReactNode } from "react";
import { MaintenanceGate } from "@/components/dkit/settings/maintenance-gate";
import { SiteBrand } from "@/components/dkit/settings/site-brand";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { NavFooter } from "@/components/dkit/navigation/nav-footer";
import { NavHeader } from "@/components/dkit/navigation/nav-header";
import { LocaleSwitcher } from "@/components/dkit/locale-switcher";

/** Portfolio chrome — sparse top bar, roomy type; hairline footer with social. */
export async function SiteShell({ children }: { children: ReactNode }) {
  return (
    <MaintenanceGate>
      <div className="flex min-h-screen flex-col">
        <header className="pt-8 pb-4">
          <div className="container mx-auto flex items-baseline justify-between gap-8">
            <div className="flex items-baseline gap-4">
              <SiteBrand showTagline={false} homeHref="/" />
              <LocaleSwitcher />
            </div>
            <nav className="min-w-0">
              <NavHeader />
            </nav>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="mt-auto border-t border-border/60 bg-muted/40">
          <div className="container mx-auto flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <SiteBrand homeHref="/" showTagline={false} />
            <NavFooter />
            <SocialLinks />
          </div>
        </footer>
      </div>
    </MaintenanceGate>
  );
}
