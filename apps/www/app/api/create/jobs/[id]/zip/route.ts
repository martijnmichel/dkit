import { NextResponse } from "next/server";
import { readCreateJob } from "@/lib/create/jobs";

export const runtime = "nodejs";

/** Prefer Railway-hosted zip; redirect when available. */
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const job = readCreateJob(id);
  if (!job) {
    return NextResponse.json(
      { error: "Job not found or expired" },
      { status: 404 },
    );
  }
  const zipUrl = job.result?.zipUrl;
  if (zipUrl) {
    return NextResponse.redirect(zipUrl);
  }
  return NextResponse.json(
    {
      error:
        "Zip is served from your Railway site after deploy succeeds (…/dkit-source.zip).",
    },
    { status: 404 },
  );
}
