import { getFaqItems, type FaqItem } from "@/lib/dkit/faq";

function groupByCategory(items: FaqItem[]): Map<string, FaqItem[]> {
  const map = new Map<string, FaqItem[]>();
  for (const item of items) {
    const key = item.category ?? "";
    const group = map.get(key);
    if (group) {
      group.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return map;
}

/** Minimal kit — semantic HTML + native details/summary (no Tailwind). */
export async function FaqList() {
  const items = await getFaqItems();

  if (items.length === 0) {
    return (
      <section>
        <p>No FAQ items published yet.</p>
      </section>
    );
  }

  const groups = groupByCategory(items);
  const hasCategories = !(groups.size === 1 && groups.has(""));

  return (
    <section>
      <style>{`
        .dkit-faq-list details {
          border-bottom: 1px solid #ddd;
        }
        .dkit-faq-list details:last-child {
          border-bottom: 0;
        }
        .dkit-faq-list summary {
          cursor: pointer;
          padding: 0.75rem 0;
          font-weight: 600;
        }
        .dkit-faq-list .dkit-faq-answer {
          padding: 0 0 1rem;
          margin: 0;
        }
        .dkit-faq-category {
          margin: 1.5rem 0 0.5rem;
          font-size: 0.875rem;
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }
      `}</style>

      <header>
        <h1>Frequently asked questions</h1>
        <p>Find answers to common questions below.</p>
      </header>

      {Array.from(groups.entries()).map(([category, groupItems]) => (
        <div key={category} className="dkit-faq-list">
          {hasCategories && category ? (
            <h2 className="dkit-faq-category">{category}</h2>
          ) : null}
          {groupItems.map((item) => (
            <details key={item.id}>
              <summary>{item.question}</summary>
              <p className="dkit-faq-answer">{item.answer}</p>
            </details>
          ))}
        </div>
      ))}
    </section>
  );
}
