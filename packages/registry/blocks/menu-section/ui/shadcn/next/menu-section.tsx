import {
  getMenuSectionBySlug,
  getMenuItems,
  formatMenuItemPrice,
  type MenuItem,
} from "@/lib/dkit/menu";
import { Badge } from "@/components/ui/badge";

function ItemRow({ item }: { item: MenuItem }) {
  const price = formatMenuItemPrice(item);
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

export async function MenuSectionBlock({
  section,
  menu,
}: {
  section: string;
  menu?: string;
}) {
  const sectionData = await getMenuSectionBySlug(section, { menu });
  const items = sectionData
    ? await getMenuItems({ section, menu })
    : [];

  if (!sectionData) {
    return (
      <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center text-muted-foreground">
        Section not found.
      </div>
    );
  }

  return (
    <section>
      <h2 className="font-heading mb-4 text-lg font-semibold tracking-tight text-foreground">
        {sectionData.title}
      </h2>
      {sectionData.description ? (
        <p className="mb-4 text-sm text-muted-foreground">
          {sectionData.description}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No items in this section yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}
