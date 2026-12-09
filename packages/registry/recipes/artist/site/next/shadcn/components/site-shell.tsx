import type { ReactNode } from "react";
import { modules } from "@/lib/dkit/config";
import { MaintenanceGate } from "@/components/dkit/settings/maintenance-gate";
import { SiteBrand } from "@/components/dkit/settings/site-brand";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { NavFooter } from "@/components/dkit/navigation/nav-footer";
import { NavHeader } from "@/components/dkit/navigation/nav-header";

const settingsInstalled = "settings" in modules;
const navigationInstalled = "navigation" in modules;

export async function SiteShell({ children }: { children: ReactNode }) {
  const chrome = (
    <>
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="min-w-0 shrink">
            {settingsInstalled ? (
              <SiteBrand showTagline={false} homeHref="/" />
            ) : (
              <a href="/" className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-tight">
                Site
              </a>
            )}
          </div>
          <div className="min-w-0 flex-1">
            {navigationInstalled ? <NavHeader /> : null}
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
          {settingsInstalled ? <SiteBrand homeHref="/" showTagline /> : null}
          {navigationInstalled ? <NavFooter /> : null}
          {settingsInstalled ? <SocialLinks /> : null}
        </div>
      </footer>
    </>
  );

  if (settingsInstalled) {
    return <MaintenanceGate>{chrome}</MaintenanceGate>;
  }
  return chrome;
}
