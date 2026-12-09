import {
  getMenuSectionBySlug,
  getMenuItems,
  formatMenuItemPrice,
  type MenuItem,
} from "@/lib/dkit/menu";

function ItemRow({ item }: { item: MenuItem }) {
  const price = formatMenuItemPrice(item);
  const dietary = item.dietary ?? [];
  const allergens = item.allergens ?? [];
  return (
    <li className="dkit-menu-item">
      <span className="dkit-menu-item__header">
        <span className="dkit-menu-item__name">{item.title}</span>
        {price ? <span className="dkit-menu-item__price">{price}</span> : null}
      </span>
      {item.description ? (
        <p className="dkit-menu-item__desc">{item.description}</p>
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
    </li>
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
    return <p>Section not found.</p>;
  }

  return (
    <section>
      <style>{`
        .dkit-menu-items {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-menu-item {
          padding: 0.75rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-menu-item:last-child {
          border-bottom: 0;
        }
        .dkit-menu-item__header {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          gap: 1rem;
        }
        .dkit-menu-item__name {
          font-weight: 600;
        }
        .dkit-menu-item__price {
          flex-shrink: 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .dkit-menu-item__desc {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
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

      <h2>{sectionData.title}</h2>
      {sectionData.description ? <p>{sectionData.description}</p> : null}
      {items.length === 0 ? (
        <p>No items in this section yet.</p>
      ) : (
        <ul className="dkit-menu-items">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}
