"use server";

import {
  authorAvatarUrl,
  authorName,
  featuredImageUrl,
  getBlogPostsPage,
  type BlogPost,
  type Paginated,
} from "@/lib/dkit/blog";
import { DEFAULT_PAGE_SIZE } from "@/lib/dkit/helpers";
import { moduleHref } from "@/lib/dkit/paths";

export type BlogInfiniteRow = {
  id: string;
  title: string;
  href: string;
  excerpt: string | null;
  published_at: string | null;
  imageUrl: string | null;
  avatar: string | null;
  name: string | null;
};

function toRow(post: BlogPost, href: string): BlogInfiniteRow {
  return {
    id: post.id,
    title: post.title,
    href,
    excerpt: post.excerpt ?? null,
    published_at: post.published_at ?? null,
    imageUrl: featuredImageUrl(post),
    avatar: authorAvatarUrl(post),
    name: authorName(post),
  };
}

export async function loadBlogInfinitePage(page: number): Promise<{
  rows: BlogInfiniteRow[];
  pagination: Paginated<BlogPost>["pagination"];
}> {
  const result = await getBlogPostsPage({ page, limit: DEFAULT_PAGE_SIZE });
  const rows = await Promise.all(
    result.data.map(async (post) =>
      toRow(post, await moduleHref("blog", post.slug)),
    ),
  );
  return { rows, pagination: result.pagination };
}
