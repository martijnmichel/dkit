import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DIRECTUS_COMPOSE_REL = "docker/directus/compose.yaml";
export const DIRECTUS_COMPOSE_DEFAULT_URL = "http://localhost:8010";
export const DIRECTUS_COMPOSE_ADMIN_EMAIL = "admin@example.com";
export const DIRECTUS_COMPOSE_ADMIN_PASSWORD = "dkit-admin";

function templatePath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    // Package root (published / monorepo packages/cli)
    path.resolve(here, "../../templates/directus/compose.yaml"),
    // From dist/
    path.resolve(here, "../templates/directus/compose.yaml"),
    path.resolve(here, "../../../cli/templates/directus/compose.yaml"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Directus compose template not found in CLI package");
}

export function directusComposeExists(projectRoot: string): boolean {
  return fs.existsSync(path.join(projectRoot, DIRECTUS_COMPOSE_REL));
}

export function writeDirectusCompose(projectRoot: string): {
  written: string;
  existed: boolean;
} {
  const dest = path.join(projectRoot, DIRECTUS_COMPOSE_REL);
  const existed = fs.existsSync(dest);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(templatePath(), dest);
  return { written: DIRECTUS_COMPOSE_REL, existed };
}

export function directusComposeInstructions(): string {
  return [
    `Start Directus:`,
    `  docker compose -f ${DIRECTUS_COMPOSE_REL} up -d`,
    `Open ${DIRECTUS_COMPOSE_DEFAULT_URL}`,
    `Login: ${DIRECTUS_COMPOSE_ADMIN_EMAIL} / ${DIRECTUS_COMPOSE_ADMIN_PASSWORD}`,
    `Create a static admin token (User → Token) and paste it when prompted.`,
  ].join("\n");
}
