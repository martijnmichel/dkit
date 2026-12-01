import {
  waitForDirectus,
  ensureStaticAdminToken,
  DIRECTUS_URL,
  DIRECTUS_STATIC_TOKEN,
} from "../test/helpers/directus-harness.ts";

await waitForDirectus();
const token = await ensureStaticAdminToken();
console.log(
  "Directus ready:",
  DIRECTUS_URL,
  "token:",
  token === DIRECTUS_STATIC_TOKEN ? "(e2e static)" : "(custom)",
);
