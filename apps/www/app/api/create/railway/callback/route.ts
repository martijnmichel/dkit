import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { publicWwwUrl } from "@/lib/registry/stripe";
import {
  RAILWAY_OAUTH_STATE_COOKIE,
  enrichWithWorkspace,
  exchangeRailwayCode,
  parseStateCookie,
} from "@/lib/create/railway-oauth";
import {
  RAILWAY_OAUTH_SID_COOKIE,
  createRailwayOAuthSession,
  railwaySidCookieOptions,
} from "@/lib/create/railway-oauth-session";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const www = publicWwwUrl();
  const createUrl = `${www}/create/`;
  const url = new URL(request.url);
  const err = url.searchParams.get("error");
  if (err) {
    return NextResponse.redirect(
      `${createUrl}?railway_error=${encodeURIComponent(err)}`,
    );
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return NextResponse.redirect(
      `${createUrl}?railway_error=${encodeURIComponent("missing_code")}`,
    );
  }

  const jar = await cookies();
  const statePayload = parseStateCookie(
    jar.get(RAILWAY_OAUTH_STATE_COOKIE)?.value,
  );
  if (
    !statePayload?.verifier ||
    !statePayload.state ||
    statePayload.state !== state
  ) {
    return NextResponse.redirect(
      `${createUrl}?railway_error=${encodeURIComponent("invalid_state")}`,
    );
  }

  try {
    const tokens = await enrichWithWorkspace(
      await exchangeRailwayCode({
        code,
        codeVerifier: statePayload.verifier,
      }),
    );
    const sid = createRailwayOAuthSession(tokens);
    const res = NextResponse.redirect(`${createUrl}?railway=connected`);
    res.cookies.set(RAILWAY_OAUTH_SID_COOKIE, sid, railwaySidCookieOptions());
    // Clear legacy fat cookie if present
    res.cookies.set("dkit_railway_oauth", "", {
      httpOnly: true,
      path: "/",
      maxAge: 0,
    });
    res.cookies.set(RAILWAY_OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      path: "/",
      maxAge: 0,
    });
    return res;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.redirect(
      `${createUrl}?railway_error=${encodeURIComponent(message.slice(0, 160))}`,
    );
  }
}
