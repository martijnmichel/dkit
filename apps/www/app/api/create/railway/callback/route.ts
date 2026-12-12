import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { publicWwwUrl } from "@/lib/registry/stripe";
import {
  RAILWAY_OAUTH_COOKIE,
  RAILWAY_OAUTH_STATE_COOKIE,
  enrichWithWorkspace,
  exchangeRailwayCode,
  parseStateCookie,
  serializeOAuthCookie,
} from "@/lib/create/railway-oauth";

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
    const res = NextResponse.redirect(`${createUrl}?railway=connected`);
    res.cookies.set(RAILWAY_OAUTH_COOKIE, serializeOAuthCookie(tokens), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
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
      `${createUrl}?railway_error=${encodeURIComponent(message.slice(0, 120))}`,
    );
  }
}
