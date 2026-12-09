"use client";

import { Button } from "@/components/ui/button";
import {
  DKIT_NPX,
  installCommandsForProduct,
  recoverCommand,
} from "@/lib/registry/install-commands";
import { SITE } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

/**
 * On ?licensed=1&session_id=… after Stripe Checkout, fetch the license key
 * from the registry API and show install instructions for the product bought.
 */
export function LicenseSuccessBanner() {
  const [key, setKey] = useState<string | null>(null);
  const [purchasedProduct, setPurchasedProduct] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("licensed") !== "1") return;
    const sessionId = params.get("session_id");
    if (!sessionId) {
      setError("Missing checkout session id");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${SITE.registryApi}/registry/v1/checkout/${encodeURIComponent(sessionId)}/license`,
        );
        const data = (await res.json()) as {
          licenseKey?: string;
          purchasedProduct?: string;
          products?: string[];
          error?: string;
        };
        if (!res.ok || !data.licenseKey) {
          throw new Error(data.error || `Could not load license (${res.status})`);
        }
        if (!cancelled) {
          setKey(data.licenseKey);
          setPurchasedProduct(
            data.purchasedProduct ?? data.products?.[data.products.length - 1],
          );
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const onCopy = useCallback(async () => {
    if (!key) return;
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard may be denied */
    }
  }, [key]);

  if (!key && !error) {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get("licensed") !== "1") return null;
    return (
      <div className="mt-6 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
        Confirming your license…
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-6 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        {error}
      </div>
    );
  }

  if (!key) return null;

  return (
    <div className="mt-6 space-y-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-4 text-sm">
      <p className="font-medium text-foreground">Purchase complete</p>
      <p className="text-muted-foreground">
        We also email this key to the address from checkout. Save it, then run{" "}
        <code className="font-mono text-xs">{DKIT_NPX} login</code>. Lost it
        later? <code className="font-mono text-xs">{recoverCommand()}</code>
      </p>
      <div className="relative overflow-hidden rounded-md border border-border bg-background">
        <pre className="m-0 overflow-x-auto px-3 py-2.5 pr-12 font-mono text-xs">
          {key}
        </pre>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onCopy}
          className={cn(
            "absolute top-1.5 right-1.5 text-muted-foreground hover:text-foreground",
            copied && "text-primary hover:text-primary",
          )}
          aria-label={copied ? "Copied" : "Copy license key"}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
      <pre className="overflow-x-auto rounded-md bg-background px-3 py-2 font-mono text-xs text-muted-foreground">
        {installCommandsForProduct(purchasedProduct, key)}
      </pre>
    </div>
  );
}
