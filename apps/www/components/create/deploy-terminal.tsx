"use client";

import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";

export type DeployTerminalLine = {
  step: string;
  message: string;
  url?: string;
  at?: string;
};

/**
 * Styled deploy log using the active shadcn preset tokens
 * (font / primary / muted / foreground) inside the preview scope.
 *
 * Shows the real DIY create command first, then streams job steps
 * as if that command were running in this terminal.
 */
export function DeployTerminal({
  command,
  lines,
  status,
  error,
  className,
}: {
  /** Exact shell command shown at the prompt (e.g. npx @kurbo/dkit create …). */
  command: string;
  lines: DeployTerminalLine[];
  status?: string | null;
  error?: string | null;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const commandLines = command
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const running = status === "running" || status === "queued";
  const idle = !status && lines.length === 0 && !error;

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lines.length, status, error, command]);

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col font-mono text-[12px] leading-relaxed",
        className,
      )}
      style={{
        background: "var(--background)",
        color: "var(--foreground)",
        fontFamily: "var(--font-sans, ui-monospace, monospace)",
      }}
      role="log"
      aria-live="polite"
      aria-relevant="additions"
    >
      <div
        className="flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-[11px]"
        style={{
          borderColor: "var(--border)",
          color: "var(--muted-foreground)",
        }}
      >
        <span
          className="inline-block size-1.5 rounded-full"
          style={{
            background:
              status === "failed"
                ? "var(--destructive)"
                : status === "succeeded"
                  ? "var(--primary)"
                  : "var(--chart-1, var(--primary))",
          }}
          aria-hidden
        />
        <span>terminal</span>
        {status ? (
          <span className="ml-auto uppercase tracking-wide opacity-70">
            {status}
          </span>
        ) : null}
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto px-3 py-3">
        {commandLines.map((line, i) => (
          <p key={`cmd-${i}`} className="break-all">
            <span style={{ color: "var(--primary)" }}>$</span>{" "}
            <span>{line}</span>
            {idle && i === commandLines.length - 1 ? (
              <span
                className="ml-0.5 inline-block animate-pulse"
                style={{ color: "var(--muted-foreground)" }}
              >
                ▍
              </span>
            ) : null}
          </p>
        ))}

        {idle ? (
          <p className="mt-3" style={{ color: "var(--muted-foreground)" }}>
            Press Deploy to install this recipe on your Railway…
          </p>
        ) : null}

        {lines.length > 0 ? (
          <ul className="mt-3 space-y-1">
            {lines.map((line, i) => (
              <li key={`${i}-${line.step}-${line.message.slice(0, 32)}`}>
                <span style={{ color: "var(--muted-foreground)" }}>›</span>{" "}
                <span style={{ color: "var(--primary)" }}>{line.step}</span>
                <span style={{ color: "var(--muted-foreground)" }}> — </span>
                <span>{line.message}</span>
                {line.url ? (
                  <>
                    {" "}
                    <a
                      href={line.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2"
                      style={{ color: "var(--chart-1, var(--primary))" }}
                    >
                      open
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        {error ? (
          <p
            className="mt-3"
            style={{ color: "var(--destructive)" }}
            role="alert"
          >
            ✗ {error}
          </p>
        ) : null}

        {status === "succeeded" ? (
          <p className="mt-3" style={{ color: "var(--primary)" }}>
            ✓ done
          </p>
        ) : null}

        {running ? (
          <p
            className="mt-2 animate-pulse"
            style={{ color: "var(--muted-foreground)" }}
          >
            ▍
          </p>
        ) : null}

        {status === "succeeded" || status === "failed" ? (
          <p className="mt-2">
            <span style={{ color: "var(--primary)" }}>$</span>
            <span
              className="ml-0.5 inline-block animate-pulse"
              style={{ color: "var(--muted-foreground)" }}
            >
              ▍
            </span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
