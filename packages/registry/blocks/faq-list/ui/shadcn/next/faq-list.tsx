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

/** Styled with shadcn theme tokens — native details/summary accordion. */
export async function FaqList() {
  const items = await getFaqItems();

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16">
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No FAQ items published yet.
        </p>
      </div>
    );
  }

  const groups = groupByCategory(items);
  const hasCategories = !(groups.size === 1 && groups.has(""));

  return (
    <div className="mx-auto max-w-2xl px-6 py-16 sm:py-20">
      <header className="mb-12 border-b border-border pb-10">
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Frequently asked questions
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
          Find answers to common questions below.
        </p>
      </header>

      {Array.from(groups.entries()).map(([category, groupItems]) => (
        <section key={category} className="mb-10 last:mb-0">
          {hasCategories && category ? (
            <h2 className="mb-4 text-xs font-medium tracking-[0.2em] text-primary uppercase">
              {category}
            </h2>
          ) : null}
          <div className="divide-y divide-border rounded-xl border border-border">
            {groupItems.map((item) => (
              <details key={item.id} className="group">
                <summary className="flex cursor-pointer select-none items-center justify-between gap-4 px-5 py-4 text-left font-medium text-foreground transition-colors hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <svg
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </summary>
                <div className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">
                  {item.answer}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
