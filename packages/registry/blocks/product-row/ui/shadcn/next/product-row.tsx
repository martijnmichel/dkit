import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ProductRowProps = {
  href: string;
  title: string;
  summary?: string | null;
  priceText?: string | null;
  imageUrl?: string | null;
  categoryName?: string | null;
  index?: number;
  className?: string;
};

export function ProductRow({
  href,
  title,
  summary,
  priceText,
  imageUrl,
  categoryName,
  index,
  className,
}: ProductRowProps) {
  return (
    <a
      href={href}
      className={cn(
        "group flex gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60",
        className,
      )}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="mt-0.5 h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-border"
        />
      ) : (
        <span className="mt-1 w-8 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
          {String((index ?? 0) + 1).padStart(2, "0")}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="font-heading block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
          {title}
        </span>
        {summary ? (
          <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
            {summary}
          </span>
        ) : null}
        <span className="mt-3 flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {categoryName ? (
            <Badge variant="outline" className="max-w-full truncate">
              {categoryName}
            </Badge>
          ) : null}
          {priceText ? (
            <Badge variant="secondary" className="max-w-full truncate">
              {priceText}
            </Badge>
          ) : null}
          <span className="ml-auto text-primary opacity-0 transition group-hover:opacity-100">
            View product →
          </span>
        </span>
      </span>
    </a>
  );
}
