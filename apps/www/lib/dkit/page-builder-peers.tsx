"use client";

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

/** Directory stub — preview always unlocks peer demos. */
export async function fetchLatestBlogPosts(options?: {
  limit?: number;
  category?: string;
}) {
  const limit = options?.limit ?? 3;
  return POSTS.filter((p) => p.status === "published").slice(0, limit);
}

export function PageBuilderContactForm() {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
      }}
      className="grid max-w-md gap-3"
    >
      <label className="grid gap-1 text-sm">
        <span>Name</span>
        <input className="rounded-md border border-border px-3 py-2" name="name" required />
      </label>
      <label className="grid gap-1 text-sm">
        <span>Email</span>
        <input
          className="rounded-md border border-border px-3 py-2"
          name="email"
          type="email"
          required
        />
      </label>
      <label className="grid gap-1 text-sm">
        <span>Message</span>
        <textarea
          className="rounded-md border border-border px-3 py-2"
          name="message"
          rows={4}
          required
        />
      </label>
      <button
        type="submit"
        className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
      >
        Send
      </button>
    </form>
  );
}

export const contactFormInstalled = true;

export const peers = {
  blog: true,
  contactForm: true,
} as const;
