"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useCallback, useState } from "react";

function normalizeCode(children: string): string {
  return children.replace(/^\n/, "").replace(/\n$/, "");
}

export function CodeBlock({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  const code = normalizeCode(children);
  const [copied, setCopied] = useState(false);

  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard may be denied */
    }
  }, [code]);

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-sm",
        className,
      )}
    >
      <pre className="m-0 overflow-x-auto px-4 py-3.5 pr-14 font-mono text-[0.8125rem] leading-relaxed text-zinc-100">
        <code className="font-[inherit] text-inherit">{code}</code>
      </pre>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onCopy}
        className={cn(
          "absolute top-2 right-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-50",
          copied && "text-primary hover:text-primary",
        )}
        aria-label={copied ? "Copied" : "Copy code"}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </div>
  );
}
