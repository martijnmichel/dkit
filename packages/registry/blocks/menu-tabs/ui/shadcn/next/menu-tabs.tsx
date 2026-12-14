import {
  getMenus,
  getMenuTree,
  formatMenuItemPrice,
  type Menu,
  type MenuSection,
  type MenuItem,
} from "@/lib/dkit/menu";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

function ItemRow({ item, currency }: { item: MenuItem; currency?: string | null }) {
  const price = formatMenuItemPrice(item, { currency });
  return (
    <li className="flex flex-col gap-1 py-3">
      <span className="flex items-baseline justify-between gap-4">
        <span className="font-heading font-medium text-foreground">{item.title}</span>
        {price ? (
          <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
            {price}
          </span>
        ) : null}
      </span>
      {item.description ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {item.description}
        </p>
      ) : null}
      <BadgeRow item={item} />
    </li>
  );
}

function BadgeRow({ item }: { item: MenuItem }) {
  const dietary = item.dietary ?? [];
  const allergens = item.allergens ?? [];
  if (dietary.length === 0 && allergens.length === 0) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1.5">
      {dietary.map((d) => (
        <Badge key={d.id ?? d.title} variant="secondary" className="text-[0.6875rem]">
          {d.title}
        </Badge>
      ))}
      {allergens.map((a) => (
        <Badge key={a.id ?? a.title} variant="outline" className="text-[0.6875rem] text-muted-foreground">
          {a.title}
        </Badge>
      ))}
    </span>
  );
}

function SectionBlock({ section, currency }: { section: MenuSection; currency?: string | null }) {
  return (
    <div className="mb-8 last:mb-0">
      <h3 className="font-heading mb-3 text-base font-semibold text-foreground">{section.title}</h3>
      {section.description ? (
        <p className="mb-3 text-sm text-muted-foreground">{section.description}</p>
      ) : null}
      <ul className="divide-y divide-border">
        {(section.items ?? []).map((item) => (
          <ItemRow key={item.id} item={item} currency={currency} />
        ))}
      </ul>
    </div>
  );
}

interface MenuTree extends Menu {
  sections?: MenuSection[];
}

export async function MenuTabs({ defaultSlug }: { defaultSlug?: string } = {}) {
  const menus = await getMenus();

  if (menus.length === 0) {
    return (
      <div className="container mx-auto px-6 py-16">
      <div className="dkit-shell--narrow mx-auto">
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No menus published yet.
        </p>
      </div>
    </div>
    );
  }

  const trees: MenuTree[] = (
    await Promise.all(
      menus.map(async (m) => {
        const tree = await getMenuTree(m.slug ?? m.id);
        return tree ?? { ...m, sections: [] };
      }),
    )
  ).filter(Boolean) as MenuTree[];

  const defaultValue = defaultSlug ?? trees[0]?.slug ?? String(trees[0]?.id);

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Our Menus
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Browse our available menus below.
        </p>
      </header>

      <Tabs defaultValue={defaultValue}>
        <TabsList className="mb-8 w-full justify-start">
          {trees.map((tree) => (
            <TabsTrigger key={tree.id} value={tree.slug ?? String(tree.id)}>
              {tree.title}
            </TabsTrigger>
          ))}
        </TabsList>

        {trees.map((tree) => {
          const sections: MenuSection[] = tree.sections ?? [];
          return (
            <TabsContent key={tree.id} value={tree.slug ?? String(tree.id)}>
              {sections.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No items in this menu yet.
                </p>
              ) : (
                sections.map((section) => (
                  <SectionBlock key={section.id} section={section} currency={tree.currency} />
                ))
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
    </div>
  );
}
