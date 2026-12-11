"use client";

import { DocsNavIconView } from "@/components/docs-nav-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  docsNavSections,
  type DocsNavLink,
  type DocsNavModuleGroup,
  type DocsNavSection,
} from "@/lib/docs-nav";
import { cn } from "@/lib/utils";
import { BookOpen, ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

function isActive(pathname: string, href: string) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const target = href.endsWith("/") ? href : `${href}/`;
  if (target === "/docs/modules/" || target === "/docs/recipes/") {
    return path === target;
  }
  return path === target || path.startsWith(target);
}

function groupContainsActive(pathname: string, group: DocsNavModuleGroup) {
  return group.items.some((item) => isActive(pathname, item.href));
}

function NavLinkRow({
  item,
  active,
}: {
  item: DocsNavLink;
  active: boolean;
}) {
  return (
    <Button
      asChild
      variant={active ? "secondary" : "ghost"}
      className={cn(
        "h-auto w-full min-w-0 justify-start overflow-hidden px-2.5 py-2",
        !active && "text-muted-foreground",
      )}
    >
      <a
        href={item.href}
        className="flex w-full min-w-0 items-center gap-2 overflow-hidden"
      >
        <DocsNavIconView icon={item.icon} directusIcon={item.directusIcon} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium leading-none">
          {item.title}
        </span>
        {item.premium ? (
          <Badge
            variant="secondary"
            className="h-4 shrink-0 px-1 text-[0.625rem] font-medium leading-none"
          >
            Premium
          </Badge>
        ) : null}
      </a>
    </Button>
  );
}

function ModuleGroup({
  group,
  pathname,
}: {
  group: DocsNavModuleGroup;
  pathname: string;
}) {
  const inCategory = groupContainsActive(pathname, group);
  const [open, setOpen] = useState(inCategory);

  useEffect(() => {
    setOpen(inCategory);
  }, [inCategory]);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="group/collapsible"
    >
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="h-8 w-full justify-start gap-1.5 px-3 text-muted-foreground hover:text-foreground"
        >
          <ChevronRight className="size-3.5 shrink-0 opacity-70 transition-transform group-data-[state=open]/collapsible:rotate-90" />
          <span className="truncate text-sm font-normal">{group.title}</span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="ml-1.5 min-w-0 space-y-0.5 border-l border-border/70 pb-1 pl-1">
          {group.items.map((item) => (
            <li key={item.href} className="min-w-0">
              <NavLinkRow item={item} active={isActive(pathname, item.href)} />
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

function SectionBlock({
  section,
  pathname,
}: {
  section: DocsNavSection;
  pathname: string;
}) {
  return (
    <div>
      <p className="mb-2 px-3 text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase">
        {section.title}
      </p>
      <ul className="space-y-0.5">
        {section.items.map((item) => (
          <li key={item.href}>
            <NavLinkRow item={item} active={isActive(pathname, item.href)} />
          </li>
        ))}
      </ul>
      {section.moduleGroups?.length ? (
        <div className="mt-2 space-y-1">
          {section.moduleGroups.map((group) => (
            <ModuleGroup key={group.id} group={group} pathname={pathname} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DocsSidebar({
  modules,
  recipes = [],
}: {
  modules: Array<{
    id: string;
    title: string;
    icon?: string;
    category?: string | null;
    premium?: boolean;
  }>;
  recipes?: Array<{ id: string; title: string; premium?: boolean }>;
}) {
  const pathname = usePathname() ?? "";
  const sections: DocsNavSection[] = docsNavSections(modules, recipes);

  return (
    <aside className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-4 py-4">
        <Button
          asChild
          variant="ghost"
          className="h-auto justify-start gap-2 px-0 py-0 hover:bg-transparent"
        >
          <a href="/docs/">
            <BookOpen className="size-4 text-primary" aria-hidden />
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Docs
            </span>
          </a>
        </Button>
        <p className="mt-1 text-xs text-muted-foreground">
          Guides and module reference
        </p>
      </div>
      <Separator className="shrink-0" />
      <ScrollArea type="scroll" className="min-h-0 flex-1 overflow-hidden">
        <nav className="space-y-6 px-2 py-4" aria-label="Documentation">
          {sections.map((section) => (
            <SectionBlock
              key={section.title}
              section={section}
              pathname={pathname}
            />
          ))}
        </nav>
      </ScrollArea>
    </aside>
  );
}
