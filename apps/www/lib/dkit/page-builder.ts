import { collections } from "@/lib/dkit/config";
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
  PageBlock,
} from "../../../../packages/registry/modules/page-builder/types";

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
} from "../../../../packages/registry/modules/page-builder/types";

export function blockImageUrl(
  _value: string | DirectusFileRef | null | undefined,
): string | null {
  return null;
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

/** Sample page for directory previews — mirrors seed.json block coverage. */
const FIXTURE: BuilderPage = {
  id: "preview-builder",
  status: "published",
  title: "Sample composed page",
  slug: "sample",
  blocks: [
    {
      collection: collections.block_hero,
      item: {
        id: "1",
        heading: "Sample: compose pages from blocks",
        subheading:
          "Demo page-builder content — hero, rich text, FAQ, cards, carousel, and CTA.",
        primary_label: "Browse modules",
        primary_href: "/docs/modules/",
        secondary_label: "Getting started",
        secondary_href: "/docs/getting-started/",
        trustline: "Sample trust line — replace before production",
      },
    },
    {
      collection: collections.block_richtext,
      item: {
        id: "2",
        title: "What to verify",
        content:
          "<p>Install this module to create pages from M2A blocks in Directus. Confirm block order, publishing, and public read access after <code>dkit add page-builder --seed</code>.</p>",
      },
    },
    {
      collection: collections.block_card_grid,
      item: {
        id: "3",
        title: "Sample: what ships with the module",
        description: "Three demo cards for grid layout.",
        cards: [
          {
            id: "c1",
            title: "Schema",
            description: "Builder pages plus typed M2A collections.",
            sort: 1,
          },
          {
            id: "c2",
            title: "Blocks",
            description: "Hero, rich text, CTA, FAQ, card grid, carousel.",
            sort: 2,
          },
          {
            id: "c3",
            title: "Access",
            description: "Public read for published composed pages.",
            sort: 3,
          },
        ],
      },
    },
    {
      collection: collections.block_faq,
      item: {
        id: "4",
        title: "Sample FAQ",
        items: [
          {
            id: "f1",
            question: "How do I open this composed page?",
            answer:
              "Visit /composed/sample (or your base path + /sample) after install.",
            sort: 1,
          },
          {
            id: "f2",
            question: "Can I add featured blog or contact blocks?",
            answer:
              "Install blog and/or contact-form, then re-run dkit add page-builder.",
            sort: 2,
          },
        ],
      },
    },
    {
      collection: collections.block_cta,
      item: {
        id: "5",
        title: "Ready to build your own page?",
        description: "Edit this sample in Directus or create a new composed page.",
        primary_label: "Read the CLI docs",
        primary_href: "/docs/cli/",
        secondary_label: "All modules",
        secondary_href: "/docs/modules/",
      },
    },
  ] as PageBlock[],
};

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
