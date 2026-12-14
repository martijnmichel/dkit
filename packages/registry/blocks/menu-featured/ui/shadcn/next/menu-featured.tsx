import {
  getMenuItems,
  menuItemImageUrl,
  formatMenuItemPrice,
  type MenuItem,
} from "@/lib/dkit/menu";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";

export async function MenuFeatured() {
  const items = await getMenuItems({ featured: true });

  if (items.length === 0) return null;

  const hrefs = Object.fromEntries(
    await Promise.all(
      items.map(async (item) => [
        item.id,
        await moduleHref("menu", item.slug),
      ] as const),
    ),
  );

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <header className="mb-10 dkit-shell--narrow mx-auto">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          From the kitchen
        </p>
        <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Featured dishes
        </h2>
      </header>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const imageUrl = menuItemImageUrl(item);
          const price = formatMenuItemPrice(item);
          const href = hrefs[item.id];
          return (
            <a
              key={item.id}
              href={href}
              className="group flex flex-col overflow-hidden rounded-xl border border-border transition-colors hover:border-primary/30"
            >
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt=""
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <span className="flex aspect-[4/3] w-full items-center justify-center bg-muted text-muted-foreground">
                  <svg
                    className="h-8 w-8"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z"
                    />
                  </svg>
                </span>
              )}
              <span className="flex flex-1 flex-col gap-1 p-4">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-heading font-medium text-foreground transition-colors group-hover:text-primary">
                    {item.title}
                  </span>
                  {price ? (
                    <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                      {price}
                    </span>
                  ) : null}
                </span>
                {item.description ? (
                  <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </span>
                ) : null}
                <BadgeRow item={item} />
              </span>
            </a>
          );
        })}
      </div>
    </div>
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
