import { randomBytes } from "node:crypto";
import type { DkitDirectusClient } from "./client.js";
import { http } from "./http.js";
import { toError } from "./errors.js";
import type { PolicyBundle } from "./types.js";

/** Shared Directus role for module server-token writes (`$server` in access JSON). */
export const DKIT_SERVER_ROLE_NAME = "dkit Server";

/** Dedicated user that holds `DIRECTUS_SERVER_TOKEN`. */
export const DKIT_SERVER_USER_EMAIL = "dkit-server@example.com";

/** Env key written by the CLI when `$server` policies are applied. */
export const DIRECTUS_SERVER_TOKEN_ENV = "DIRECTUS_SERVER_TOKEN";

/** Access role sentinel — same idea as `$public`. */
export const DKIT_SERVER_ROLE_SENTINEL = "$server";

export function accessUsesServerRole(access: PolicyBundle | undefined): boolean {
  return Boolean(
    access?.access?.some((row) => row.role === DKIT_SERVER_ROLE_SENTINEL),
  );
}

function randomSecret(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

function asList<T>(payload: { data?: T[] } | T[] | null | undefined): T[] {
  if (!payload) return [];
  return Array.isArray(payload) ? payload : (payload.data ?? []);
}

/**
 * Ensure the shared `dkit Server` role + user exist and return a static token
 * for `DIRECTUS_SERVER_TOKEN`. Prefer `preferredToken` when the project already
 * has one so re-installs do not rotate secrets.
 */
export async function ensureDkitServerIdentity(
  client: DkitDirectusClient,
  opts: {
    preferredToken?: string;
    onLog?: (message: string) => void;
  } = {},
): Promise<{ roleId: string; userId: string; token: string }> {
  const log = opts.onLog ?? (() => undefined);

  const roles = asList<{ id: string; name: string }>(
    await http(client, {
      path: "/roles",
      method: "GET",
      params: { limit: -1, fields: "id,name" },
    }),
  );

  let roleId: string | undefined = roles.find(
    (r) => r.name === DKIT_SERVER_ROLE_NAME,
  )?.id;
  if (!roleId) {
    log(`→ Creating role ${DKIT_SERVER_ROLE_NAME}…`);
    const created = await http<{ data?: { id: string }; id?: string }>(client, {
      path: "/roles",
      method: "POST",
      body: {
        name: DKIT_SERVER_ROLE_NAME,
        icon: "vpn_key",
        description:
          "Least-privilege role for dkit server actions (cart, etc.). Token → DIRECTUS_SERVER_TOKEN.",
        admin_access: false,
        app_access: false,
      },
    });
    roleId = created.data?.id ?? created.id;
    if (!roleId) {
      throw new Error(`Failed to create role ${DKIT_SERVER_ROLE_NAME}`);
    }
  } else {
    log(`→ Reusing role ${DKIT_SERVER_ROLE_NAME}`);
  }

  const users = asList<{ id: string; email: string }>(
    await http(client, {
      path: "/users",
      method: "GET",
      params: { limit: -1, fields: "id,email" },
    }),
  );
  const existingUser = users.find((u) => u.email === DKIT_SERVER_USER_EMAIL);

  const token = opts.preferredToken?.trim() || randomSecret(32);

  if (!existingUser?.id) {
    log(`→ Creating user ${DKIT_SERVER_USER_EMAIL} (static token)…`);
    const created = await http<{ data?: { id: string }; id?: string }>(client, {
      path: "/users",
      method: "POST",
      body: {
        email: DKIT_SERVER_USER_EMAIL,
        password: randomSecret(24),
        status: "active",
        role: roleId,
        token,
        first_name: "dkit",
        last_name: "Server",
      },
    });
    const userId = created.data?.id ?? created.id;
    if (!userId) {
      throw new Error(`Failed to create user ${DKIT_SERVER_USER_EMAIL}`);
    }
    return { roleId, userId, token };
  }

  const userId = existingUser.id;
  log(`→ Syncing static token on ${DKIT_SERVER_USER_EMAIL}…`);
  try {
    await http(client, {
      path: `/users/${userId}`,
      method: "PATCH",
      body: {
        role: roleId,
        status: "active",
        token,
      },
    });
  } catch (err) {
    throw toError(err, `Failed to update ${DKIT_SERVER_USER_EMAIL} token`);
  }

  return { roleId, userId, token };
}
