import { getMenus } from "@/lib/dkit/menu";
import { moduleHref } from "@/lib/dkit/paths";

export async function MenuIndex() {
  const menus = await getMenus();

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Menus
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Explore our menus.
        </p>
      </header>

      {menus.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No menus published yet.
        </p>
      ) : (
        <ul className="space-y-1">
          {await Promise.all(
            menus.map(async (menu) => {
              const href = await moduleHref("menu", menu.slug);
              return (
                <li key={menu.id}>
                  <a
                    href={href}
                    className="group flex items-baseline justify-between gap-4 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60"
                  >
                    <span>
                      <span className="font-heading block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                        {menu.title}
                      </span>
                      {menu.summary ? (
                        <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                          {menu.summary}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-sm text-primary opacity-0 transition group-hover:opacity-100">
                      View →
                    </span>
                  </a>
                </li>
              );
            }),
          )}
        </ul>
      )}
    </div>
    </div>
  );
}
