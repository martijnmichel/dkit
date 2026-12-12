import { NextResponse } from "next/server";
import { publicJobView, startCreateJob } from "@/lib/create/jobs";
import {
  RAILWAY_OAUTH_COOKIE,
  ensureFreshRailwayToken,
  parseOAuthCookie,
  serializeOAuthCookie,
} from "@/lib/create/railway-oauth";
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

    const raw = readCookie(request, RAILWAY_OAUTH_COOKIE);
    const tokens = parseOAuthCookie(raw);
    if (!tokens) {
      return NextResponse.json(
        { error: "Connect Railway first" },
        { status: 401 },
      );
    }

    let fresh = tokens;
    try {
      fresh = await ensureFreshRailwayToken(tokens);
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
      res.cookies.set(RAILWAY_OAUTH_COOKIE, serializeOAuthCookie(fresh), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
