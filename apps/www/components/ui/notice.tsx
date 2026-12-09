import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const noticeVariants = cva(
  "rounded-lg border text-sm [&_a]:underline-offset-4 [&_a]:hover:underline",
  {
    variants: {
      variant: {
        default: "border-border bg-muted/40 text-foreground",
        info: "border-sky-500/30 bg-sky-500/5 text-sky-950 dark:text-sky-200",
        warning:
          "border-amber-500/40 bg-amber-500/5 text-amber-950 dark:text-amber-200",
      },
      size: {
        default: "px-4 py-3",
        sm: "px-0 py-0 border-0 bg-transparent text-xs",
      },
    },
    compoundVariants: [
      {
        variant: "warning",
        size: "sm",
        className: "text-amber-700 dark:text-amber-400",
      },
      {
        variant: "info",
        size: "sm",
        className: "text-sky-700 dark:text-sky-400",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Notice({
  className,
  variant,
  size,
  title,
  children,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof noticeVariants> & {
    title?: React.ReactNode;
  }) {
  return (
    <div
      role="note"
      data-slot="notice"
      data-variant={variant ?? "default"}
      className={cn(noticeVariants({ variant, size }), className)}
      {...props}
    >
      {title ? (
        <p className="font-medium text-foreground dark:text-inherit">{title}</p>
      ) : null}
      {children ? (
        <div className={cn(title ? "mt-1 text-muted-foreground" : null)}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

export { Notice, noticeVariants };
