import { NextResponse } from "next/server";
import { publicJobView, startCreateJob } from "@/lib/create/jobs";
import { ensureFreshRailwayToken } from "@/lib/create/railway-oauth";
import {
  RAILWAY_OAUTH_SID_COOKIE,
  railwaySidCookieOptions,
  readRailwayOAuthSession,
  writeRailwayOAuthSession,
} from "@/lib/create/railway-oauth-session";
import type { CreateThemeState } from "@/lib/create/themes";

export const runtime = "nodejs";
export const maxDuration = 300;

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      recipeId?: string;
      projectName?: string;
      licenseKey?: string;
      directusLicenseKey?: string;
      adminEmail?: string;
      multilocales?: boolean;
      theme?: CreateThemeState;
    };

    if (!body.recipeId?.trim()) {
      return NextResponse.json(
        { error: "recipeId is required" },
        { status: 400 },
      );
    }

    const sid = readCookie(request, RAILWAY_OAUTH_SID_COOKIE);
    const tokens = readRailwayOAuthSession(sid);
    if (!tokens || !sid) {
      return NextResponse.json(
        { error: "Connect Railway first" },
        { status: 401 },
      );
    }

    let fresh = tokens;
    try {
      fresh = await ensureFreshRailwayToken(tokens);
      if (fresh.accessToken !== tokens.accessToken) {
        writeRailwayOAuthSession(sid, fresh);
      }
    } catch (e) {
      return NextResponse.json(
        {
          error:
            e instanceof Error
              ? e.message
              : "Railway session expired — Connect Railway again",
        },
        { status: 401 },
      );
    }

    const job = startCreateJob({
      recipeId: body.recipeId.trim(),
      projectName: body.projectName,
      railwayToken: fresh.accessToken,
      licenseKey: body.licenseKey,
      directusLicenseKey: body.directusLicenseKey,
      adminEmail: body.adminEmail,
      multilocales: Boolean(body.multilocales),
      theme: body.theme,
    });

    const res = NextResponse.json(publicJobView(job), { status: 201 });
    if (fresh.accessToken !== tokens.accessToken) {
      res.cookies.set(
        RAILWAY_OAUTH_SID_COOKIE,
        sid,
        railwaySidCookieOptions(),
      );
    }
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
