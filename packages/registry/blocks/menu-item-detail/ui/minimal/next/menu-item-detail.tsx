import {
  getMenuItemBySlug,
  menuItemImageUrl,
  formatMenuItemPrice,
} from "@/lib/dkit/menu";
import { moduleHref } from "@/lib/dkit/paths";

export async function MenuItemDetail({ slug }: { slug: string }) {
  const basePath = await moduleHref("menu");
  const item = await getMenuItemBySlug(slug);

  if (!item) {
    return (
      <div>
        <p><strong>Item not found</strong></p>
        <p><a href={basePath}>← Back to menu</a></p>
      </div>
    );
  }

  const imageUrl = menuItemImageUrl(item);
  const price = formatMenuItemPrice(item);
  const dietary = item.dietary ?? [];
  const allergens = item.allergens ?? [];

  return (
    <article>
      <style>{`
        .dkit-menu-detail__back {
          display: inline-block;
          margin-bottom: 1.5rem;
        }
        .dkit-menu-detail__image {
          width: 100%;
          max-width: 100%;
          aspect-ratio: 16/9;
          object-fit: cover;
          margin-bottom: 1.5rem;
        }
        .dkit-menu-detail__price {
          font-size: 1.25rem;
          color: var(--dkit-muted, #555);
          margin: 0.5rem 0 0;
        }
        .dkit-menu-detail__desc {
          margin: 1.5rem 0 0;
          line-height: 1.7;
          color: var(--dkit-muted, #555);
        }
        .dkit-menu-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 0.375rem;
          margin-top: 0.75rem;
        }
        .dkit-menu-badge {
          display: inline-block;
          font-size: 0.75rem;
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

      <p>
        <a href={basePath} className="dkit-menu-detail__back">← Back to menu</a>
      </p>

      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="dkit-menu-detail__image"
        />
      ) : null}

      <h1>{item.title}</h1>

      {price ? <p className="dkit-menu-detail__price">{price}</p> : null}

      {(dietary.length > 0 || allergens.length > 0) && (
        <div className="dkit-menu-badges">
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
        </div>
      )}

      {item.description ? (
        <p className="dkit-menu-detail__desc">{item.description}</p>
      ) : null}
    </article>
  );
}
