import { spawnSync } from "node:child_process";
import { NextResponse } from "next/server";
import {
  normalizePresetCode,
  valuesFromDecode,
  type DecodedPreset,
} from "@/lib/create/themes";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      code?: string;
    };
    const code = normalizePresetCode(body.code ?? "");
    if (!code) {
      return NextResponse.json({ error: "preset code required" }, { status: 400 });
    }

    const res = spawnSync(
      "npx",
      ["--yes", "shadcn@latest", "preset", "decode", code, "--json"],
      {
        encoding: "utf8",
        timeout: 60_000,
        env: { ...process.env, npm_config_loglevel: "error" },
      },
    );

    if (res.status !== 0) {
      return NextResponse.json(
        {
          error:
            res.stderr?.trim() ||
            res.stdout?.trim() ||
            `preset decode failed (${res.status})`,
        },
        { status: 400 },
      );
    }

    const stdout = (res.stdout || "").trim();
    const jsonStart = stdout.indexOf("{");
    if (jsonStart < 0) {
      return NextResponse.json(
        { error: "preset decode returned no JSON" },
        { status: 500 },
      );
    }
    const parsed = JSON.parse(stdout.slice(jsonStart)) as {
      code?: string;
      version?: string;
      values?: Record<string, unknown>;
      url?: string;
    };

    const decoded: DecodedPreset = {
      code: parsed.code ?? code,
      version: parsed.version,
      values: valuesFromDecode(parsed.values ?? {}),
      url: parsed.url,
    };

    return NextResponse.json(decoded);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
