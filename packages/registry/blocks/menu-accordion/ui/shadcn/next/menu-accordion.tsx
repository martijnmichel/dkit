import {
  getMenuTree,
  formatMenuItemPrice,
  type MenuSection,
  type MenuItem,
} from "@/lib/dkit/menu";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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

export async function MenuAccordion({ slug }: { slug: string }) {
  const tree = await getMenuTree(slug);

  if (!tree) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">Menu not found</p>
        <p className="mt-2">The menu you're looking for doesn't exist.</p>
      </div>
    </div>
    );
  }

  const sections: MenuSection[] = tree.sections ?? [];
  const currency = tree.currency;

  if (sections.length === 0) {
    return (
      <div className="container mx-auto px-6 py-16">
      <div className="dkit-shell--narrow mx-auto">
        <h1 className="font-heading mb-6 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {tree.title}
        </h1>
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No menu items published yet.
        </p>
      </div>
    </div>
    );
  }

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {tree.title}
        </h1>
        {tree.summary ? (
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {tree.summary}
          </p>
        ) : null}
      </header>

      <Accordion type="multiple" className="rounded-xl border border-border px-5">
        {sections.map((section) => (
          <AccordionItem key={section.id} value={String(section.id)}>
            <AccordionTrigger className="font-heading text-base font-semibold">
              {section.title}
            </AccordionTrigger>
            <AccordionContent>
              {section.description ? (
                <p className="mb-3 text-sm text-muted-foreground">
                  {section.description}
                </p>
              ) : null}
              <ul className="divide-y divide-border">
                {(section.items ?? []).map((item) => (
                  <ItemRow key={item.id} item={item} currency={currency} />
                ))}
              </ul>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
    </div>
  );
}
