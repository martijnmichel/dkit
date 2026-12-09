import { DocsSidebar } from "@/components/docs-sidebar";
import { listRecipes } from "@/lib/recipes";
import { getModuleIcon, getRegistry } from "@/lib/registry";

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const modules = getRegistry()
    .items.filter((i) => i.type === "dkit:module")
    .map((m) => ({
      id: m.id,
      title: m.title,
      icon: getModuleIcon(m.id),
    }));
  const recipes = listRecipes().map((r) => ({
    id: r.id,
    title: r.title,
  }));

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] w-full max-w-7xl">
      <div className="sticky top-0 hidden h-[calc(100svh-3.5rem)] w-56 shrink-0 overflow-hidden border-r border-border md:block lg:w-60">
        <DocsSidebar modules={modules} recipes={recipes} />
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
