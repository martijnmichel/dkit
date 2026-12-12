import { NextResponse } from "next/server";
import { publicJobView, readCreateJob } from "@/lib/create/jobs";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const job = readCreateJob(id);
  if (!job) {
    return NextResponse.json({ error: "Job not found or expired" }, { status: 404 });
  }
  return NextResponse.json(publicJobView(job));
}
