import { NextResponse } from "next/server";
import {
  RAILWAY_OAUTH_STATE_COOKIE,
  buildRailwayAuthorizeUrl,
  createPkcePair,
  railwayOAuthConfigured,
  serializeStateCookie,
} from "@/lib/create/railway-oauth";

export const runtime = "nodejs";

export async function GET() {
  if (!railwayOAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "Railway OAuth is not configured. Set RAILWAY_OAUTH_CLIENT_ID and RAILWAY_OAUTH_CLIENT_SECRET.",
      },
      { status: 503 },
    );
  }

  const { verifier, challenge, state } = createPkcePair();
  const url = buildRailwayAuthorizeUrl({
    state,
    codeChallenge: challenge,
  });

  const res = NextResponse.redirect(url);
  res.cookies.set(RAILWAY_OAUTH_STATE_COOKIE, serializeStateCookie({ state, verifier }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
