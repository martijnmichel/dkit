import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { moduleBasePath, modules } from "@/lib/dkit/config";
import { MaintenanceGate } from "@/components/dkit/settings/maintenance-gate";
import { SiteBrand } from "@/components/dkit/settings/site-brand";
import { SocialLinks } from "@/components/dkit/settings/social-links";
import { NavFooter } from "@/components/dkit/navigation/nav-footer";
import { NavHeader } from "@/components/dkit/navigation/nav-header";
import { CartDrawer } from "@/components/dkit/cart/drawer";
import { CartSidebarRail } from "@/components/dkit/cart/sidebar-rail";
import { LocaleSwitcher } from "./locale-switcher";

const settingsInstalled = "settings" in modules;
const navigationInstalled = "navigation" in modules;
const blogInstalled = "blog" in modules;
const productsInstalled = "products" in modules;
const cartInstalled = "cart" in modules;

const linkClass =
  "text-sm text-[color:var(--color-ink-muted)] no-underline transition hover:text-[color:var(--color-accent)]";

/**
 * Layout chrome: when settings / navigation are installed, compose seeded
 * brand + menus. Falls back to a simple static header otherwise.
 * Products / cart appear when those modules are in dkit.json.
 */
export async function SiteShell({ children }: { children: ReactNode }) {
  const t = await getTranslations("Shell");

  const blogHref = blogInstalled ? moduleBasePath("blog", "/blog") : null;
  const productsHref = productsInstalled
    ? moduleBasePath("products", "/products")
    : null;

  const staticLinks = (
    <>
      {blogHref ? (
        <Link href={blogHref} className={linkClass}>
          {t("blog")}
        </Link>
      ) : null}
      {productsHref ? (
        <Link href={productsHref} className={linkClass}>
          {t("products")}
        </Link>
      ) : null}
    </>
  );

  const chrome = (
    <div className="flex min-h-screen">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-[color:var(--color-line)] bg-[color:var(--color-paper)]/80 backdrop-blur-md">
          <div className="container flex items-center justify-between gap-4 py-3">
            <div className="min-w-0 shrink">
              {settingsInstalled ? (
                <SiteBrand showTagline={false} homeHref="/" />
              ) : (
                <Link
                  href="/"
                  className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-tight text-[color:var(--color-ink)] no-underline"
                >
                  dkit
                  <span className="ml-2 text-sm font-normal text-[color:var(--color-ink-muted)]">
                    {t("tag")}
                  </span>
                </Link>
              )}
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-4">
              {navigationInstalled ? (
                <>
                  <NavHeader />
                  {productsHref ? (
                    <Link href={productsHref} className={linkClass}>
                      {t("products")}
                    </Link>
                  ) : null}
                </>
              ) : (
                <nav className="flex gap-4">{staticLinks}</nav>
              )}
              {cartInstalled ? <CartDrawer /> : null}
              <LocaleSwitcher />
            </div>
          </div>
        </header>

        <div className="min-w-0 flex-1">{children}</div>

        <footer className="border-t border-[color:var(--color-line)] bg-[color:var(--color-paper)]">
          <div className="container flex flex-col gap-6 py-10">
            {settingsInstalled ? (
              <SiteBrand homeHref="/" showTagline />
            ) : null}
            {navigationInstalled ? <NavFooter /> : null}
            {settingsInstalled ? <SocialLinks /> : null}
            {!settingsInstalled && !navigationInstalled ? (
              <p className="text-sm text-[color:var(--color-ink-muted)]">
                Install{" "}
                <code className="font-mono text-xs">settings</code> and{" "}
                <code className="font-mono text-xs">navigation</code> to wire
                seeded chrome into this layout. Use the locale switcher to change{" "}
                <code className="font-mono text-xs">getRequestLocale()</code>.
              </p>
            ) : null}
          </div>
        </footer>
      </div>
      {cartInstalled ? <CartSidebarRail /> : null}
    </div>
  );

  if (settingsInstalled) {
    return <MaintenanceGate>{chrome}</MaintenanceGate>;
  }

  return chrome;
}
