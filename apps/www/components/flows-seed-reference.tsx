import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { parseFlowsBundle } from "@/lib/services-docs";
import { Workflow } from "lucide-react";

/** Directus flows under services/ — not the TypeScript fetch API. */
export function FlowsSeedReference({
  flows: flowsRaw,
}: {
  flows?: unknown;
}) {
  const { flows, operationsCount } = parseFlowsBundle(flowsRaw);
  if (flows.length === 0) return null;

  return (
    <section id="flows" className="scroll-mt-24 space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-foreground">
          <Workflow className="size-5 text-primary" aria-hidden />
          Flows
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Optional Directus flows from <code>services/</code>. Applied on{" "}
          <code>dkit add</code>.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-0">
          <CardDescription>
            <code>services/flows.json</code>
            {operationsCount > 0
              ? ` · ${operationsCount} operation(s)`
              : null}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {flows.map((f) => (
            <div key={f.name} className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-foreground">{f.name}</strong>
                {f.status ? (
                  <Badge variant="outline" className="font-mono">
                    {f.status}
                  </Badge>
                ) : null}
                {f.trigger ? (
                  <Badge variant="secondary" className="font-mono">
                    {f.trigger}
                  </Badge>
                ) : null}
              </div>
              {f.description ? (
                <p className="text-sm text-muted-foreground">{f.description}</p>
              ) : null}
              {f.options?.collections?.length || f.options?.scope?.length ? (
                <p className="font-mono text-[0.75rem] text-muted-foreground">
                  {[
                    f.options.type,
                    f.options.scope?.join(", "),
                    f.options.collections?.join(", "),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </section>
  );
}
