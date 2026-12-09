import type { ReactNode } from "react";
import { MaintenanceGate } from "@/components/dkit/settings/maintenance-gate";
import { SiteBrand } from "@/components/dkit/settings/site-brand";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { NavFooter } from "@/components/dkit/navigation/nav-footer";
import { NavHeader } from "@/components/dkit/navigation/nav-header";
import { LocaleSwitcher } from "@/components/dkit/locale-switcher";

/** Editorial masthead — sticky blur bar, brand left, nav + locale right. */
export async function SiteShell({ children }: { children: ReactNode }) {
  return (
    <MaintenanceGate>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-6">
            <div className="flex shrink-0 items-center">
              <SiteBrand showTagline={false} homeHref="/" />
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
              <NavHeader />
              <LocaleSwitcher />
            </div>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t bg-muted/40">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
            <SiteBrand homeHref="/" showTagline />
            <NavFooter />
            <SocialLinks />
          </div>
        </footer>
      </div>
    </MaintenanceGate>
  );
}
