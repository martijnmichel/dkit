import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type ProductCardProps = {
  href: string;
  title: string;
  summary?: string | null;
  priceText?: string | null;
  imageUrl?: string | null;
  categoryName?: string | null;
  className?: string;
};

export function ProductCard({
  href,
  title,
  summary,
  priceText,
  imageUrl,
  categoryName,
  className,
}: ProductCardProps) {
  return (
    <a
      href={href}
      className={cn(
        "group block h-full no-underline transition hover:-translate-y-0.5",
        className,
      )}
    >
      <Card className="h-full overflow-hidden pt-0 shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt=""
            className="aspect-[16/10] w-full object-cover"
          />
        ) : (
          <div className="aspect-[16/10] w-full bg-muted" />
        )}
        <CardHeader className="min-w-0">
          <div className="mb-1 flex min-w-0 flex-wrap items-center gap-1">
            {categoryName ? (
              <Badge variant="outline" className="max-w-full truncate text-[10px]">
                {categoryName}
              </Badge>
            ) : null}
            {priceText ? (
              <Badge variant="secondary" className="max-w-full truncate">
                {priceText}
              </Badge>
            ) : null}
          </div>
          <CardTitle className="line-clamp-2 text-xl transition-colors group-hover:text-primary">
            {title}
          </CardTitle>
        </CardHeader>
        {summary ? (
          <CardContent className="flex-1">
            <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
              {summary}
            </p>
          </CardContent>
        ) : (
          <div className="flex-1" />
        )}
        <CardFooter className="mt-auto">
          <span className="text-sm font-medium text-primary">
            View product →
          </span>
        </CardFooter>
      </Card>
    </a>
  );
}
