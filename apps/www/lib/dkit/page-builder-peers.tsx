/** Directory stub — real installs get this from `dkit add page-builder`. */
export async function fetchLatestBlogPosts(_options?: {
  limit?: number;
  category?: string;
}) {
  return [] as Array<{
    id: string;
    title: string;
    slug: string;
    excerpt?: string | null;
    published_at?: string | null;
    featured_image?: string | { id: string } | null;
  }>;
}

export function PageBuilderContactForm() {
  return null;
}

export const contactFormInstalled = false;

export const peers = {
  blog: false,
  contactForm: false,
} as const;
