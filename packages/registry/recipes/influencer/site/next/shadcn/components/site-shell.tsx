import type { ReactNode } from "react";
import { MaintenanceGate } from "@/components/dkit/settings/maintenance-gate";
import { SiteBrand } from "@/components/dkit/settings/site-brand";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { NavFooter } from "@/components/dkit/navigation/nav-footer";
import { NavHeader } from "@/components/dkit/navigation/nav-header";
import { LocaleSwitcher } from "@/components/dkit/locale-switcher";

/** Creator chrome — sticky bar with brand + social up top; compact footer. */
export async function SiteShell({ children }: { children: ReactNode }) {
  return (
    <MaintenanceGate>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-6">
            <div className="flex shrink-0 items-center gap-3">
              <SiteBrand showTagline={false} homeHref="/" />
              <LocaleSwitcher />
            </div>
            <div className="hidden min-w-0 flex-1 items-center justify-center sm:flex">
              <NavHeader />
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-3">
              <div className="sm:hidden">
                <NavHeader />
              </div>
              <SocialLinks />
            </div>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t bg-muted/40">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <SiteBrand homeHref="/" showTagline={false} />
            <NavFooter />
            <SocialLinks />
          </div>
        </footer>
      </div>
    </MaintenanceGate>
  );
}
