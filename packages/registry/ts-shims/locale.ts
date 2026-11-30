/** Authoring shim — installed apps use generated lib/dkit/locale.ts */
export async function getRequestLocale(): Promise<string> {
  return "en-US";
}
