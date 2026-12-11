import { CodeBlock } from "@/components/code-block";
import { headingIdFromChildren } from "@/lib/docs-content";
import { cn } from "@/lib/utils";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function MarkdownCodeBlock({ children }: { children: string }) {
  return <CodeBlock>{children}</CodeBlock>;
}

const components: Components = {
  h2({ children }) {
    const id = headingIdFromChildren(children);
    return (
      <h2 id={id} className="scroll-mt-24">
        {children}
      </h2>
    );
  },
  h3({ children }) {
    const id = headingIdFromChildren(children);
    return (
      <h3 id={id} className="scroll-mt-24 text-lg font-semibold tracking-tight">
        {children}
      </h3>
    );
  },
  a({ href, children }) {
    const external = href?.startsWith("http");
    return (
      <a
        href={href}
        {...(external
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {children}
      </a>
    );
  },
  img({ src, alt }) {
    if (!src) return null;
    return (
      <img
        src={src}
        alt={alt ?? ""}
        className="my-6 w-full rounded-xl border border-border bg-muted/30"
        loading="lazy"
      />
    );
  },
  table({ children }) {
    return (
      <div className="my-6 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
          {children}
        </table>
      </div>
    );
  },
  thead({ children }) {
    return <thead className="bg-muted/50">{children}</thead>;
  },
  th({ children }) {
    return (
      <th className="border-b border-border px-3 py-2.5 font-semibold text-foreground">
        {children}
      </th>
    );
  },
  td({ children }) {
    return (
      <td className="border-b border-border px-3 py-2.5 align-top text-foreground/90">
        {children}
      </td>
    );
  },
  ul({ children }) {
    return <ul className="list-disc space-y-2 pl-5">{children}</ul>;
  },
  ol({ children }) {
    return <ol className="list-decimal space-y-2 pl-5">{children}</ol>;
  },
  blockquote({ children }) {
    return (
      <blockquote className="border-l-2 border-primary/40 pl-4 text-muted-foreground">
        {children}
      </blockquote>
    );
  },
  pre({ children }) {
    const child = Array.isArray(children) ? children[0] : children;
    if (
      child &&
      typeof child === "object" &&
      "props" in child &&
      typeof (child as { props?: { children?: unknown } }).props?.children ===
        "string"
    ) {
      return (
        <MarkdownCodeBlock>
          {(child as { props: { children: string } }).props.children}
        </MarkdownCodeBlock>
      );
    }
    return <pre>{children}</pre>;
  },
  code({ className, children }) {
    const text = String(children).replace(/\n$/, "");
    if (className?.includes("language-")) {
      return <code className={className}>{text}</code>;
    }
    return <code>{text}</code>;
  },
};

export function DocsMarkdown({
  source,
  className,
}: {
  source: string;
  className?: string;
}) {
  return (
    <div className={cn("docs-markdown space-y-4", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
