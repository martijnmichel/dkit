import { NextResponse } from "next/server";
import {
  ensureFreshRailwayToken,
  railwayOAuthConfigured,
} from "@/lib/create/railway-oauth";
import {
  RAILWAY_OAUTH_SID_COOKIE,
  deleteRailwayOAuthSession,
  railwaySidCookieOptions,
  readRailwayOAuthSession,
  writeRailwayOAuthSession,
} from "@/lib/create/railway-oauth-session";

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

  const sid = readCookie(request, RAILWAY_OAUTH_SID_COOKIE);
  const tokens = readRailwayOAuthSession(sid);
  if (!tokens || !sid) {
    return NextResponse.json({ configured: true, connected: false });
  }

  try {
    const fresh = await ensureFreshRailwayToken(tokens);
    if (
      fresh.accessToken !== tokens.accessToken ||
      fresh.workspaceName !== tokens.workspaceName
    ) {
      writeRailwayOAuthSession(sid, fresh);
    }
    return NextResponse.json({
      configured: true,
      connected: true,
      workspaceName: fresh.workspaceName ?? null,
      expiresAt: fresh.expiresAt,
    });
  } catch {
    deleteRailwayOAuthSession(sid);
    const res = NextResponse.json({ configured: true, connected: false });
    res.cookies.set(RAILWAY_OAUTH_SID_COOKIE, "", {
      ...railwaySidCookieOptions(0),
      maxAge: 0,
    });
    return res;
  }
}

export async function DELETE(request: Request) {
  const sid = readCookie(request, RAILWAY_OAUTH_SID_COOKIE);
  deleteRailwayOAuthSession(sid);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(RAILWAY_OAUTH_SID_COOKIE, "", {
    ...railwaySidCookieOptions(0),
    maxAge: 0,
  });
  res.cookies.set("dkit_railway_oauth", "", {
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
