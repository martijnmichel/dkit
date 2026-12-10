import { NextResponse } from "next/server";
import { login, setSessionCookie } from "@/lib/auth";
import { clientIp, rateLimitOk } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!rateLimitOk(`login:${ip}`)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  let email = "";
  let password = "";
  const ct = req.headers.get("content-type") || "";
  try {
    if (ct.includes("application/json")) {
      const body = (await req.json()) as { email?: string; password?: string };
      email = String(body.email ?? "");
      password = String(body.password ?? "");
    } else {
      const form = await req.formData();
      email = String(form.get("email") ?? "");
      password = String(form.get("password") ?? "");
    }
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_body" }, { status: 400 });
  }

  const ok = await login(email, password);
  if (!ok) {
    return NextResponse.json({ ok: false, error: "invalid_credentials" }, { status: 401 });
  }

  await setSessionCookie(email.trim().toLowerCase());
  return NextResponse.json({ ok: true });
}
