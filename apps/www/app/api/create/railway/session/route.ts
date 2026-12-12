import { NextResponse } from "next/server";
import {
  RAILWAY_OAUTH_COOKIE,
  ensureFreshRailwayToken,
  parseOAuthCookie,
  railwayOAuthConfigured,
  serializeOAuthCookie,
} from "@/lib/create/railway-oauth";

export const runtime = "nodejs";

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export async function GET(request: Request) {
  if (!railwayOAuthConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
    });
  }

  const raw = readCookie(request, RAILWAY_OAUTH_COOKIE);
  const tokens = parseOAuthCookie(raw);
  if (!tokens) {
    return NextResponse.json({ configured: true, connected: false });
  }

  try {
    const fresh = await ensureFreshRailwayToken(tokens);
    const res = NextResponse.json({
      configured: true,
      connected: true,
      workspaceName: fresh.workspaceName ?? null,
      expiresAt: fresh.expiresAt,
    });
    if (fresh.accessToken !== tokens.accessToken) {
      res.cookies.set(RAILWAY_OAUTH_COOKIE, serializeOAuthCookie(fresh), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch {
    const res = NextResponse.json({ configured: true, connected: false });
    res.cookies.set(RAILWAY_OAUTH_COOKIE, "", {
      httpOnly: true,
      path: "/",
      maxAge: 0,
    });
    return res;
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(RAILWAY_OAUTH_COOKIE, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  res.cookies.set("dkit_railway_oauth_state", "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  return res;
}
