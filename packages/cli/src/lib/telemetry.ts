/**
 * Anonymous CLI usage → telemetry.dkit.run (own ingest + dashboard).
 *
 * Opt out: DO_NOT_TRACK=1, DKIT_TELEMETRY=0, or --no-telemetry.
 * Local monorepo / linked CLI never sends (same gate as registry API host).
 * Never sends paths, tokens, URLs, or other project contents.
 */

import { arch, platform } from "node:os";
import { isLocalMonorepoCli } from "./license.js";

const DEFAULT_HOST = "https://telemetry.dkit.run";

export type TelemetryProps = Record<
  string,
  string | number | boolean | undefined | null
>;

let disabledByFlag = false;
let pending: Promise<void> | null = null;

/** In-flight command; completed on finishCliCommand / process.exit. */
let active: {
  name: string;
  startedAt: number;
  props: TelemetryProps;
  sent: boolean;
} | null = null;

export function setTelemetryDisabled(disabled: boolean): void {
  disabledByFlag = disabled;
}

function envDisabled(): boolean {
  if (disabledByFlag) return true;
  // Monorepo / `pnpm dkit` / demos:pack — only published @kurbo/dkit reports.
  if (isLocalMonorepoCli()) return true;
  const dnt = process.env.DO_NOT_TRACK ?? process.env.DO_NOT_TRACK_DNT;
  if (dnt === "1" || dnt === "true" || dnt === "yes") return true;
  const flag = process.env.DKIT_TELEMETRY;
  if (flag === "0" || flag === "false" || flag === "no") return true;
  if (process.env.DKIT_NO_TELEMETRY === "1") return true;
  return false;
}

function hostUrl(): string {
  return (
    process.env.DKIT_TELEMETRY_URL?.replace(/\/$/, "") ||
    DEFAULT_HOST
  );
}

function sanitize(
  data: TelemetryProps,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && v.length > 64) {
      out[k] = v.slice(0, 64);
      continue;
    }
    out[k] = v;
  }
  return out;
}

function queueName(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const name = (err as { name?: unknown }).name;
  if (typeof name === "string" && name.length > 0) {
    return name.slice(0, 64);
  }
  return "Error";
}

function enqueueSend(payload: Record<string, string | number | boolean>): void {
  const version = String(payload.version ?? "0.1.0");
  const send = (async () => {
    try {
      await fetch(`${hostUrl()}/api/v1/event`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": `dkit-cli/${version}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(1500),
      });
    } catch {
      /* ignore — analytics must never break the CLI */
    }
  })();

  pending = pending ? pending.then(() => send) : send;
}

/** Start tracking a command (preAction). Outcome is sent on finishCliCommand. */
export function beginCliCommand(
  name: string,
  data: TelemetryProps = {},
): void {
  if (envDisabled()) return;
  const eventName = name.slice(0, 50);
  active = {
    name: eventName,
    startedAt: Date.now(),
    props: { ...data },
    sent: false,
  };
}

/**
 * Complete the active command event with outcome.
 * Safe to call multiple times — only the first send wins.
 */
export function finishCliCommand(outcome: {
  exitCode?: number;
  error?: unknown;
} = {}): void {
  if (envDisabled() || !active || active.sent) return;

  const durationMs = Math.max(0, Date.now() - active.startedAt);
  const exitCode =
    typeof outcome.exitCode === "number" && Number.isFinite(outcome.exitCode)
      ? Math.trunc(outcome.exitCode)
      : outcome.error
        ? 1
        : 0;
  const err = queueName(outcome.error);

  active.sent = true;
  const version = String(active.props.version ?? "0.1.0");
  enqueueSend(
    sanitize({
      name: active.name,
      ...active.props,
      version,
      os: platform(),
      arch: arch(),
      isCi:
        process.env.CI === "true" || process.env.CI === "1" ? true : undefined,
      exitCode,
      ok: exitCode === 0,
      durationMs,
      errorName: err,
    }),
  );
  active = null;
}

/** @deprecated Prefer beginCliCommand + finishCliCommand. */
export function trackCliEvent(
  name: string,
  data: TelemetryProps = {},
): void {
  beginCliCommand(name, data);
  finishCliCommand({ exitCode: 0 });
}

/** Wait briefly for queued events (call once before exit). */
export async function flushTelemetry(ms = 800): Promise<void> {
  if (active && !active.sent) {
    finishCliCommand({ exitCode: 0 });
  }
  if (!pending) return;
  await Promise.race([
    pending,
    new Promise<void>((r) => setTimeout(r, ms)),
  ]);
}

/** Flush on process.exit (commands often exit before run()'s finally). */
export function installTelemetryExitFlush(): void {
  const original = process.exit.bind(process);
  let flushing = false;
  process.exit = ((code?: number) => {
    const exitCode = code ?? 0;
    if (active && !active.sent) {
      finishCliCommand({ exitCode });
    }
    if (flushing || !pending) {
      original(code);
      return undefined as never;
    }
    flushing = true;
    void flushTelemetry(500).finally(() => original(code ?? 0));
    return undefined as never;
  }) as typeof process.exit;
}
