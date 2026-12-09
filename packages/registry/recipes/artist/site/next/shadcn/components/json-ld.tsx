import type { Thing, WithContext, Graph } from "schema-dts";

/** Next.js JSON-LD helper — typed with schema-dts (see nextjs.org/docs/app/guides/json-ld). */
export function JsonLd({
  data,
}: {
  data: WithContext<Thing> | Graph | WithContext<Thing>[];
}) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
