"use client";

/**
 * Directory stub — mirrors installed `lib/dkit/page-builder-peers.tsx`
 * when blog + contact-form peers are present.
 */
import { ContactForm } from "../../../../packages/registry/blocks/contact-form-ui/ui/shadcn/next/contact-form";

const POSTS = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    title: "Sample post: getting started",
    slug: "sample-getting-started",
    excerpt:
      "Demo content so you can verify list/detail UI, relations, and .dkit-prose.",
    published_at: "2026-01-15T10:00:00.000Z",
    featured_image: "55555555-5555-4555-8555-555555555555",
    status: "published",
  },
  {
    id: "66666666-6666-4666-8666-666666666666",
    title: "Sample post: modeling notes",
    slug: "sample-modeling-notes",
    excerpt:
      "Second demo post — status, publish date, and prose without a featured image.",
    published_at: "2026-01-22T14:30:00.000Z",
    featured_image: null as string | null,
    status: "published",
  },
];

export async function fetchLatestBlogPosts(options?: {
  limit?: number;
  category?: string;
}) {
  const limit = options?.limit ?? 3;
  return POSTS.filter((p) => p.status === "published").slice(0, limit);
}

export { ContactForm as PageBuilderContactForm };
export const contactFormInstalled = true;

export const peers = {
  blog: true,
  contactForm: true,
} as const;
