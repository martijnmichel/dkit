import { DkitWordmark } from "@/components/dkit-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/seo";
import { BookOpen, Boxes, Compass, Plus } from "lucide-react";
import type { ReactNode } from "react";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      className={className}
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    // h-14 on the header itself so border-b is inside the box (avoids 1px body scroll on /create).
    <header className="box-border flex h-14 items-center border-b border-border bg-background">
      <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between gap-4 px-6">
        <a
          href="/"
          className="inline-flex items-center no-underline hover:no-underline"
        >
          <DkitWordmark />
        </a>
        <nav className="flex items-center gap-1">
          <Button asChild variant="ghost" size="sm" className="gap-1.5">
            <a href="/docs/why/">
              <Compass className="size-3.5" aria-hidden />
              Why
            </a>
          </Button>
          <Button asChild variant="ghost" size="sm" className="gap-1.5">
            <a href="/docs/">
              <BookOpen className="size-3.5" aria-hidden />
              Docs
            </a>
          </Button>
          <Button asChild variant="ghost" size="sm" className="gap-1.5">
            <a href="/docs/modules/">
              <Boxes className="size-3.5" aria-hidden />
              Modules
            </a>
          </Button>
          <Button asChild variant="ghost" size="sm" className="gap-1.5">
            <a href={SITE.github}>
              <GitHubIcon className="size-3.5" />
              GitHub
            </a>
          </Button>
          <ThemeToggle />
          <Button asChild size="sm" className="ml-1 gap-1">
            <a href="/create/">
              <Plus className="size-3.5" aria-hidden />
              New
            </a>
          </Button>
        </nav>
      </div>
    </header>
  );
}

function FooterLink({
  href,
  children,
  external,
}: {
  href: string;
  children: ReactNode;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      className="text-muted-foreground hover:text-foreground hover:no-underline"
      {...(external
        ? { rel: "noopener noreferrer", target: "_blank" }
        : {})}
    >
      {children}
    </a>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-background">
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <a
              href="/"
              className="inline-flex items-center no-underline hover:no-underline"
            >
              <DkitWordmark />
            </a>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">
              Install Directus modules you own — schema, access, flows, and UI
              for Next.js.
            </p>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              Need a Next.js + Directus build?{" "}
              <a
                href={SITE.kurboQuote}
                className="text-foreground underline-offset-4 hover:underline"
                rel="noopener noreferrer"
                target="_blank"
              >
                Get a quote
              </a>
            </p>
          </div>

          <div>
            <p className="text-sm font-medium text-foreground">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <FooterLink href="/docs/why/">Why dkit</FooterLink>
              </li>
              <li>
                <FooterLink href="/docs/">Docs</FooterLink>
              </li>
              <li>
                <FooterLink href="/docs/getting-started/">
                  Getting started
                </FooterLink>
              </li>
              <li>
                <FooterLink href="/docs/modules/">Modules</FooterLink>
              </li>
              <li>
                <FooterLink href="/create/">Create</FooterLink>
              </li>
              <li>
                <FooterLink href="/docs/cli/">CLI</FooterLink>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-medium text-foreground">Resources</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <FooterLink href={SITE.github} external>
                  GitHub
                </FooterLink>
              </li>
              <li>
                <FooterLink href={SITE.githubFeatureRequest} external>
                  Request a feature
                </FooterLink>
              </li>
              <li>
                <FooterLink href={SITE.githubModuleRequest} external>
                  Request a module
                </FooterLink>
              </li>
              <li>
                <FooterLink href={SITE.githubBugReport} external>
                  Report a bug
                </FooterLink>
              </li>
              <li>
                <FooterLink
                  href="https://www.npmjs.com/package/@kurbo/dkit"
                  external
                >
                  npm · @kurbo/dkit
                </FooterLink>
              </li>
              <li>
                <FooterLink href="https://directusmobile.app" external>
                  Directus Mobile
                </FooterLink>
              </li>
              <li>
                <FooterLink href={SITE.kurbo} external>
                  Kurbo
                </FooterLink>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-medium text-foreground">Legal</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <FooterLink href="/privacy/">Privacy</FooterLink>
              </li>
              <li>
                <FooterLink href={`${SITE.github}/blob/main/LICENSE`} external>
                  MIT (open core)
                </FooterLink>
                <FooterLink href="/docs/premium/">Premium</FooterLink>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-border pt-6 text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Kurbo · dkit</p>
        </div>
      </div>
    </footer>
  );
}
