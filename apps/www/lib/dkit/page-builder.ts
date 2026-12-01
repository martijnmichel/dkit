import { previewAssetUrl } from "@/lib/preview/seeds";
import { buildPageBuilderPreviewPage } from "@/lib/sandpack/mocks";
import type {
  BlockCardGridCard,
  BlockCarouselSlide,
  BlockFaqItem,
  BlockFeaturedBlog,
  BlockFeaturedBlogPost,
  BuilderPage,
  DirectusFileRef,
  GetPageBuilderPageBySlugOptions,
  GetPageBuilderPagesOptions,
} from "../../../../packages/registry-premium/modules/page-builder/types";

export type {
  BlockCardGrid,
  BlockCardGridCard,
  BlockCarousel,
  BlockCarouselSlide,
  BlockContact,
  BlockCta,
  BlockFaq,
  BlockFaqItem,
  BlockFeaturedBlog,
  BlockFeaturedBlogPost,
  BlockHero,
  BlockRichtext,
  BuilderPage,
  BuilderPagesBlocksRow,
  GetPageBuilderPageBySlugOptions,
  GetPageBuilderPagesOptions,
  Page,
  PageBlock,
} from "../../../../packages/registry-premium/modules/page-builder/types";

export function blockImageUrl(
  value: string | DirectusFileRef | null | undefined,
): string | null {
  return previewAssetUrl("page-builder", value);
}

function sortBySort<T extends { sort?: number | null }>(
  rows: T[] | null | undefined,
): T[] {
  if (!Array.isArray(rows)) return [];
  return [...rows].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
}

export function faqItems(block: {
  items?: BlockFaqItem[] | null;
}): BlockFaqItem[] {
  return sortBySort(block.items);
}

export function cardGridCards(block: {
  cards?: BlockCardGridCard[] | null;
}): BlockCardGridCard[] {
  return sortBySort(block.cards);
}

export function carouselSlides(block: {
  slides?: BlockCarouselSlide[] | null;
}): BlockCarouselSlide[] {
  return sortBySort(block.slides);
}

export function featuredBlogPosts(
  raw: BlockFeaturedBlog["posts"] | null | undefined,
): BlockFeaturedBlogPost[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is BlockFeaturedBlogPost =>
      !!item && typeof item === "object" && "title" in item && "slug" in item,
  );
}

export async function resolveFeaturedBlogPosts(
  item: BlockFeaturedBlog,
): Promise<BlockFeaturedBlogPost[]> {
  return featuredBlogPosts(item.posts);
}

/** Seed-driven fixture — same blocks as `dkit add page-builder --seed` (+ companions). */
const FIXTURE = buildPageBuilderPreviewPage() as unknown as BuilderPage;

export async function getPageBuilderPages(
  _options: GetPageBuilderPagesOptions = {},
): Promise<BuilderPage[]> {
  return [FIXTURE];
}

export async function getPageBuilderPageBySlug(
  slug: string,
  _options: GetPageBuilderPageBySlugOptions = {},
): Promise<BuilderPage | null> {
  return slug === FIXTURE.slug ? FIXTURE : null;
}

export async function getPageBuilderPageById(
  id: string,
): Promise<BuilderPage | null> {
  return id === FIXTURE.id ? FIXTURE : null;
}

/** @deprecated prefer getPageBuilderPageBySlug */
export const getBuilderPage = getPageBuilderPageBySlug;
/** @deprecated prefer getPageBuilderPages */
export const getBuilderPages = getPageBuilderPages;
