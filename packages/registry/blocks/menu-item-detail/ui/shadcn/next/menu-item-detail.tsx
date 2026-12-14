import {
  getMenuItemBySlug,
  menuItemImageUrl,
  formatMenuItemPrice,
} from "@/lib/dkit/menu";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function MenuItemDetail({ slug }: { slug: string }) {
  const basePath = await moduleHref("menu");
  const item = await getMenuItemBySlug(slug);

  if (!item) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">Item not found</p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to menu
        </a>
      </div>
    </div>
    );
  }

  const imageUrl = menuItemImageUrl(item);
  const price = formatMenuItemPrice(item);
  const dietary = item.dietary ?? [];
  const allergens = item.allergens ?? [];

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <a
        href={basePath}
        className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
      >
        ← Back to menu
      </a>

      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="mb-10 aspect-[16/9] w-full rounded-xl object-cover ring-1 ring-border"
        />
      ) : null}

      <header className="border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
          {item.title}
        </h1>
        {price ? (
          <p className="mt-4 text-xl tabular-nums text-muted-foreground">
            {price}
          </p>
        ) : null}
        {(dietary.length > 0 || allergens.length > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {dietary.map((d) => (
              <Badge key={d.id ?? d.title} variant="secondary">
                {d.title}
              </Badge>
            ))}
            {allergens.map((a) => (
              <Badge key={a.id ?? a.title} variant="outline" className="text-muted-foreground">
                {a.title}
              </Badge>
            ))}
          </div>
        )}
      </header>

      {item.description ? (
        <div className="mt-10">
          <p className="text-base leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        </div>
      ) : null}
    </div>
    </article>
  );
}
