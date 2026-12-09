import type { ReactNode } from "react";
import { MaintenanceGate } from "@/components/dkit/settings/maintenance-gate";
import { SiteBrand } from "@/components/dkit/settings/site-brand";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { NavFooter } from "@/components/dkit/navigation/nav-footer";
import { NavHeader } from "@/components/dkit/navigation/nav-header";
import { LocaleSwitcher } from "@/components/dkit/locale-switcher";

/** Corporate chrome — solid top bar, centered nav, utility locale; column footer. */
export async function SiteShell({ children }: { children: ReactNode }) {
  return (
    <MaintenanceGate>
      <div className="flex min-h-screen flex-col">
        <header className="border-b bg-background">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
            <div className="flex shrink-0 items-center">
              <SiteBrand showTagline={false} homeHref="/" />
            </div>
            <div className="hidden min-w-0 flex-1 items-center justify-center md:flex">
              <NavHeader />
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-3 md:ml-0">
              <div className="md:hidden">
                <NavHeader />
              </div>
              <LocaleSwitcher />
            </div>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t bg-muted">
          <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 md:grid-cols-[1.2fr_1fr_auto]">
            <div className="space-y-3">
              <SiteBrand homeHref="/" showTagline />
            </div>
            <NavFooter />
            <div className="md:justify-self-end">
              <SocialLinks />
            </div>
          </div>
        </footer>
      </div>
    </MaintenanceGate>
  );
}
