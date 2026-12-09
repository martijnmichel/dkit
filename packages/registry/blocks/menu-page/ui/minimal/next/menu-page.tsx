import {
  getMenuTree,
  formatMenuItemPrice,
  type MenuSection,
  type MenuItem,
} from "@/lib/dkit/menu";

function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function ItemRow({ item, currency }: { item: MenuItem; currency?: string | null }) {
  const price = formatMenuItemPrice(item, { currency });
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

function SectionBlock({ section, currency }: { section: MenuSection; currency?: string | null }) {
  const id = slugify(section.title);
  return (
    <section id={id}>
      <h2>{section.title}</h2>
      {section.description ? <p>{section.description}</p> : null}
      <ul className="dkit-menu-items">
        {(section.items ?? []).map((item) => (
          <ItemRow key={item.id} item={item} currency={currency} />
        ))}
      </ul>
    </section>
  );
}

export async function MenuPage({ slug }: { slug: string }) {
  const tree = await getMenuTree(slug);

  if (!tree) {
    return (
      <div>
        <p><strong>Menu not found</strong></p>
        <p>The menu you're looking for doesn't exist.</p>
      </div>
    );
  }

  const sections: MenuSection[] = tree.sections ?? [];

  if (sections.length === 0) {
    return (
      <section>
        <h1>{tree.title}</h1>
        <p>No menu items published yet.</p>
      </section>
    );
  }

  return (
    <section>
      <style>{`
        .dkit-menu-nav {
          position: sticky;
          top: 0;
          background: var(--dkit-bg, #fff);
          border-bottom: 1px solid var(--dkit-border, #ddd);
          overflow-x: auto;
          z-index: 10;
          padding: 0.75rem 0;
          margin-bottom: 2rem;
        }
        .dkit-menu-nav ul {
          display: flex;
          gap: 1.5rem;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-menu-nav a {
          white-space: nowrap;
          text-decoration: none;
          color: var(--dkit-muted, #555);
          font-size: 0.875rem;
        }
        .dkit-menu-nav a:hover {
          color: var(--dkit-fg, #000);
        }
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

      <header>
        <h1>{tree.title}</h1>
        {tree.summary ? <p>{tree.summary}</p> : null}
      </header>

      <nav className="dkit-menu-nav">
        <ul>
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${slugify(s.title)}`}>{s.title}</a>
            </li>
          ))}
        </ul>
      </nav>

      <div>
        {sections.map((section) => (
          <SectionBlock key={section.id} section={section} currency={tree.currency} />
        ))}
      </div>
    </section>
  );
}
