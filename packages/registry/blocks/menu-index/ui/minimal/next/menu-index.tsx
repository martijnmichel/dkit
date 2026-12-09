import { getMenus } from "@/lib/dkit/menu";
import { moduleHref } from "@/lib/dkit/paths";

export async function MenuIndex() {
  const menus = await getMenus();

  return (
    <section>
      <style>{`
        .dkit-menu-index {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-menu-index > li {
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-menu-index > li:last-child {
          border-bottom: 0;
        }
        .dkit-menu-index__title {
          margin: 0;
          font-size: 1.25rem;
        }
        .dkit-menu-index__desc {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
      `}</style>

      <header>
        <h1>Menus</h1>
        <p>Explore our menus.</p>
      </header>

      {menus.length === 0 ? (
        <p>No menus published yet.</p>
      ) : (
        <ul className="dkit-menu-index">
          {await Promise.all(
            menus.map(async (menu) => {
              const href = await moduleHref("menu", menu.slug);
              return (
                <li key={menu.id}>
                  <h2 className="dkit-menu-index__title">
                    <a href={href}>{menu.title}</a>
                  </h2>
                  {menu.summary ? (
                    <p className="dkit-menu-index__desc">{menu.summary}</p>
                  ) : null}
                </li>
              );
            }),
          )}
        </ul>
      )}
    </section>
  );
}
