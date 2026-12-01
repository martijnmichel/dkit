import { NextResponse } from "next/server";
import { recoverLicenseByEmail } from "@/lib/registry/recover";

export const runtime = "nodejs";

const GENERIC =
  "If a license exists for that email, we sent the key. Check your inbox (and spam).";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
    };
    const email = body.email?.trim() || "";
    if (!email) {
      return NextResponse.json({ error: "email is required" }, { status: 400 });
    }

    const result = await recoverLicenseByEmail(email);
    console.log(`recover ${email} → ${result.detail}`);

    return NextResponse.json({
      ok: true as const,
      message: GENERIC,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
