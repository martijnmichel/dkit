"use client";

import { useState } from "react";
import {
  formatMenuItemPrice,
  type Menu,
  type MenuSection,
  type MenuItem,
} from "@/lib/dkit/menu";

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
  return (
    <div style={{ marginBottom: "1.5rem" }}>
      <h3>{section.title}</h3>
      {section.description ? <p>{section.description}</p> : null}
      <ul className="dkit-menu-items">
        {(section.items ?? []).map((item) => (
          <ItemRow key={item.id} item={item} currency={currency} />
        ))}
      </ul>
    </div>
  );
}

interface MenuTree extends Menu {
  sections?: MenuSection[];
}

export function MenuTabsClient({
  trees,
  defaultSlug,
}: {
  trees: MenuTree[];
  defaultSlug?: string;
}) {
  const [active, setActive] = useState(
    defaultSlug ?? trees[0]?.slug ?? String(trees[0]?.id ?? ""),
  );

  if (trees.length === 0) {
    return (
      <section>
        <p>No menus published yet.</p>
      </section>
    );
  }

  const activeTree = trees.find((t) => (t.slug ?? String(t.id)) === active);
  const sections: MenuSection[] = activeTree?.sections ?? [];
  const currency = activeTree?.currency;

  return (
    <section>
      <style>{`
        .dkit-menu-tablist {
          display: flex;
          gap: 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
          margin-bottom: 1.5rem;
        }
        .dkit-menu-tab {
          padding: 0.5rem 1rem;
          background: none;
          border: none;
          border-bottom: 2px solid transparent;
          cursor: pointer;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-muted, #555);
        }
        .dkit-menu-tab[aria-selected="true"] {
          color: var(--dkit-fg, #000);
          border-bottom-color: var(--dkit-accent, #0F766E);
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
        <h1>Our Menus</h1>
        <p>Browse our available menus below.</p>
      </header>

      <div role="tablist" className="dkit-menu-tablist">
        {trees.map((tree) => {
          const val = tree.slug ?? String(tree.id);
          return (
            <button
              key={tree.id}
              role="tab"
              aria-selected={active === val}
              className="dkit-menu-tab"
              onClick={() => setActive(val)}
            >
              {tree.title}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {sections.length === 0 ? (
          <p>No items in this menu yet.</p>
        ) : (
          sections.map((section) => (
            <SectionBlock key={section.id} section={section} currency={currency} />
          ))
        )}
      </div>
    </section>
  );
}
