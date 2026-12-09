import {
  getMenuItems,
  menuItemImageUrl,
  formatMenuItemPrice,
  type MenuItem,
} from "@/lib/dkit/menu";
import { moduleHref } from "@/lib/dkit/paths";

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
    <section>
      <style>{`
        .dkit-menu-featured-grid {
          display: grid;
          gap: 1.5rem;
          grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-menu-featured-card {
          display: flex;
          flex-direction: column;
          text-decoration: none;
          color: inherit;
          border: 1px solid var(--dkit-border, #ddd);
          overflow: hidden;
        }
        .dkit-menu-featured-card img {
          width: 100%;
          aspect-ratio: 4/3;
          object-fit: cover;
        }
        .dkit-menu-featured-card__body {
          padding: 1rem;
        }
        .dkit-menu-featured-card__header {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          gap: 0.5rem;
        }
        .dkit-menu-featured-card__name {
          font-weight: 600;
        }
        .dkit-menu-featured-card__price {
          flex-shrink: 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .dkit-menu-featured-card__desc {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .dkit-menu-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 0.375rem;
          margin-top: 0.5rem;
        }
        .dkit-menu-badge {
          display: inline-block;
          font-size: 0.6875rem;
          padding: 0.125rem 0.5rem;
          border-radius: 9999px;
        }
        .dkit-menu-badge--dietary {
          background: var(--dkit-badge-bg, #f0f0f0);
          color: var(--dkit-fg, #000);
        }
        .dkit-menu-badge--allergen {
          border: 1px solid var(--dkit-border, #ddd);
          color: var(--dkit-muted, #555);
        }
      `}</style>

      <header>
        <p><small>From the kitchen</small></p>
        <h2>Featured dishes</h2>
      </header>

      <ul className="dkit-menu-featured-grid">
        {items.map((item) => {
          const imageUrl = menuItemImageUrl(item);
          const price = formatMenuItemPrice(item);
          const dietary = item.dietary ?? [];
          const allergens = item.allergens ?? [];
          return (
            <li key={item.id}>
              <a href={hrefs[item.id]} className="dkit-menu-featured-card">
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrl} alt="" />
                ) : null}
                <div className="dkit-menu-featured-card__body">
                  <div className="dkit-menu-featured-card__header">
                    <span className="dkit-menu-featured-card__name">{item.title}</span>
                    {price ? (
                      <span className="dkit-menu-featured-card__price">{price}</span>
                    ) : null}
                  </div>
                  {item.description ? (
                    <p className="dkit-menu-featured-card__desc">{item.description}</p>
                  ) : null}
                  {(dietary.length > 0 || allergens.length > 0) && (
                    <span className="dkit-menu-badges">
                      {dietary.map((d) => (
                        <span key={d.id ?? d.title} className="dkit-menu-badge dkit-menu-badge--dietary">
                          {d.title}
                        </span>
                      ))}
                      {allergens.map((a) => (
                        <span key={a.id ?? a.title} className="dkit-menu-badge dkit-menu-badge--allergen">
                          {a.title}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
