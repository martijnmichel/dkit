import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { RailwayApiError } from "./client.js";

const ALWAYS_EXCLUDE = [
  "node_modules",
  ".git",
  ".next",
  ".nuxt",
  ".venv",
  "dist",
  ".turbo",
  ".cache",
  "coverage",
  "*.tsbuildinfo",
];

export type UploadRailwaySourceOpts = {
  token: string;
  projectId: string;
  environmentId: string;
  /** When set, deploy into this service; otherwise Railway may create one. */
  serviceId?: string;
  cwd: string;
  /** Optional deploy message. */
  message?: string;
};

export type UploadRailwaySourceResult = {
  deploymentId?: string;
  url?: string;
  logsUrl?: string;
  serviceId?: string;
};

/**
 * Bundle `cwd` (respecting .gitignore) and POST to Railway's `/up` endpoint
 * (same path the official CLI uses — not GraphQL).
 */
export async function uploadRailwaySource(
  opts: UploadRailwaySourceOpts,
): Promise<UploadRailwaySourceResult> {
  const tarball = await createDeployTarball(opts.cwd);
  const url = new URL(
    `https://backboard.railway.com/project/${opts.projectId}/environment/${opts.environmentId}/up`,
  );
  if (opts.serviceId) url.searchParams.set("serviceId", opts.serviceId);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.token}`,
      "Content-Type": "application/gzip",
      ...(opts.message
        ? { "X-Railway-Deploy-Message": opts.message.slice(0, 200) }
        : {}),
    },
    body: tarball,
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    /* non-json */
  }

  if (!res.ok) {
    throw new RailwayApiError(
      `Railway upload failed (HTTP ${res.status}): ${text.slice(0, 400)}`,
      res.status,
      json,
    );
  }

  const logsUrl =
    typeof json.logsUrl === "string"
      ? json.logsUrl
      : typeof json.logs_url === "string"
        ? json.logs_url
        : undefined;
  const deploymentId =
    typeof json.id === "string"
      ? json.id
      : typeof json.deploymentId === "string"
        ? json.deploymentId
        : undefined;

  return {
    deploymentId,
    logsUrl,
    url: typeof json.url === "string" ? json.url : undefined,
    serviceId:
      opts.serviceId ??
      (logsUrl ? parseServiceIdFromLogsUrl(logsUrl) : undefined),
  };
}

export function parseServiceIdFromLogsUrl(logsUrl: string): string | undefined {
  try {
    const u = new URL(logsUrl);
    const fromPath = u.pathname.match(/\/service\/([^/?#]+)/)?.[1];
    if (fromPath) return fromPath;
    return (
      u.searchParams.get("service") ??
      u.searchParams.get("serviceId") ??
      undefined
    );
  } catch {
    return undefined;
  }
}

async function createDeployTarball(cwd: string): Promise<Buffer> {
  const root = path.resolve(cwd);
  if (!fs.existsSync(root)) {
    throw new Error(`Deploy cwd does not exist: ${root}`);
  }

  const excludes = ALWAYS_EXCLUDE.flatMap((p) => ["--exclude", p]);
  // Prefer git archive when available (honours .gitignore)
  const gitTar = await tryGitArchive(root);
  if (gitTar) return gitTar;

  return runTar(root, excludes);
}

async function tryGitArchive(root: string): Promise<Buffer | null> {
  if (!fs.existsSync(path.join(root, ".git"))) return null;
  return new Promise((resolve) => {
    const child = spawn(
      "git",
      ["archive", "--format=tar.gz", "HEAD"],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
    );
    const chunks: Buffer[] = [];
    child.stdout?.on("data", (c: Buffer) => chunks.push(c));
    child.on("close", (code) => {
      if (code === 0 && chunks.length) resolve(Buffer.concat(chunks));
      else resolve(null);
    });
    child.on("error", () => resolve(null));
  });
}

function runTar(root: string, excludes: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "tar",
      ["-czf", "-", ...excludes, "-C", root, "."],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const chunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    child.stdout?.on("data", (c: Buffer) => chunks.push(c));
    child.stderr?.on("data", (c: Buffer) => errChunks.push(c));
    child.on("close", (code) => {
      if (code === 0) {
        resolve(Buffer.concat(chunks));
        return;
      }
      reject(
        new Error(
          `tar failed (${code}): ${Buffer.concat(errChunks).toString("utf8").slice(0, 300)}`,
        ),
      );
    });
    child.on("error", reject);
  });
}
