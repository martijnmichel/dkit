/** Authoring shim — installed apps may generate lib/dkit/page-builder-peers.ts */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchLatestBlogPosts(_options?: {
  limit?: number;
  category?: string;
}): Promise<any[]> {
  return [];
}

export const contactFormInstalled = false;

export function PageBuilderContactForm() {
  return null;
}
