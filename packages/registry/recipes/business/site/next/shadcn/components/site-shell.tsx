import type { ReactNode } from "react";
import { MaintenanceGate } from "@/components/dkit/settings/maintenance-gate";
import { SiteBrand } from "@/components/dkit/settings/site-brand";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { NavFooter } from "@/components/dkit/navigation/nav-footer";
import { NavHeader } from "@/components/dkit/navigation/nav-header";

export async function SiteShell({ children }: { children: ReactNode }) {
  return (
    <MaintenanceGate>
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="min-w-0 shrink">
            <SiteBrand showTagline={false} homeHref="/" />
          </div>
          <div className="min-w-0 flex-1">
            <NavHeader />
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
          <SiteBrand homeHref="/" showTagline />
          <NavFooter />
          <SocialLinks />
        </div>
      </footer>
    </MaintenanceGate>
  );
}
