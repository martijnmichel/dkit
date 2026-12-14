import { getFaqItems, type FaqItem } from "@/lib/dkit/faq";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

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

export async function FaqList() {
  const items = await getFaqItems();

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-6 py-16">
      <div className="dkit-shell--narrow mx-auto">
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No FAQ items published yet.
        </p>
      </div>
    </div>
    );
  }

  const groups = groupByCategory(items);
  const hasCategories = !(groups.size === 1 && groups.has(""));

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Frequently asked questions
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Find answers to common questions below.
        </p>
      </header>

      {Array.from(groups.entries()).map(([category, groupItems]) => (
        <section key={category || "all"} className="mb-10 last:mb-0">
          {hasCategories && category ? (
            <h2 className="mb-4 text-xs font-medium tracking-[0.2em] text-primary uppercase">
              {category}
            </h2>
          ) : null}
          <Accordion
            type="multiple"
            className="rounded-xl border border-border px-5"
          >
            {groupItems.map((item) => (
              <AccordionItem key={item.id} value={String(item.id)}>
                <AccordionTrigger className="text-base">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </div>
    </div>
  );
}
