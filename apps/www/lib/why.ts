import type { LucideIcon } from "lucide-react";
import { FolderGit2, Layers, Rocket, Boxes } from "lucide-react";

export type WhySection = {
  id: string;
  title: string;
  /** One-line homepage blurb */
  summary: string;
  /** Supporting sentence under the summary on the homepage */
  detail: string;
  icon: LucideIcon;
  /** Longer copy for /why */
  paragraphs: string[];
  points: string[];
  nextHref: string;
  nextLabel: string;
};

export const WHY_SECTIONS: WhySection[] = [
  {
    id: "ship-faster",
    title: "Ship faster",
    summary:
      "Skip reinventing Directus collections, policies, fetch helpers, and Next routes.",
    detail:
      "One dkit add gets you a working feature instead of another integration weekend.",
    icon: Rocket,
    paragraphs: [
      "Standing up Directus and Next is the easy part. The slow part is inventing collections, writing access rules, wiring typed fetches, and building the first screens so everything matches.",
      "dkit collapses that middle layer. init connects your project; add applies schema and policies, drops services into lib/dkit, and installs UI into your repo — ready to run against your Directus instance.",
    ],
    points: [
      "Schema, access, services, and UI in one command",
      "Seed sample content when you want a demo that looks real",
      "Interactive prompts or --yes for CI",
    ],
    nextHref: "/docs/getting-started/",
    nextLabel: "Getting started",
  },
  {
    id: "stop-rebuilding",
    title: "Stop rebuilding every project",
    summary:
      "Blog, pages, contact, nav — same CLI, same shape, next client.",
    detail:
      "Distribution for Directus + Next, not a one-off starter you fork and forget.",
    icon: Boxes,
    paragraphs: [
      "Most teams rebuild the same CMS features on every engagement: posts and authors, a contact form, settings, a nav tree. Field names drift, policies get reinvented, and the Next app never quite matches the last project.",
      "Modules give you a repeatable install. Run the same add on the next repo, keep a collection prefix that fits the project, and start from a known shape instead of another blank schema.",
    ],
    points: [
      "Shared modules across clients and internal apps",
      "Collection prefix and route base path per install",
      "Browse the directory, then install what you need",
    ],
    nextHref: "/docs/modules/",
    nextLabel: "Browse modules",
  },
  {
    id: "real-stack",
    title: "Start from a real stack",
    summary:
      "Working collections, access, and UI you own — not mock routes and a blank Directus.",
    detail:
      "Compose the site from installable modules instead of greenfield schema design.",
    icon: Layers,
    paragraphs: [
      "Empty Directus plus hand-rolled Next pages force you to invent the product data model before you have a product. Mock routes hide that gap until content and permissions show up late.",
      "dkit modules ship a vertical slice: collections and relations, public/admin policies, typed helpers, and UI blocks that query the same shape. You start from something real, then compose the next module on top.",
    ],
    points: [
      "Collections and relations applied to your Directus project",
      "Policies that match how the UI actually reads and writes",
      "Add blog, pages, contact, navigation, settings as you need them",
    ],
    nextHref: "/docs/modules/",
    nextLabel: "See what modules include",
  },
  {
    id: "own-what-you-install",
    title: "Own what you install",
    summary:
      "Schema, services, and blocks land in your repo — restyle, extend, replace.",
    detail:
      "Open code for Directus + Next, not a locked CMS theme or black-box package.",
    icon: FolderGit2,
    paragraphs: [
      "Starters and themes often trap you behind an abstraction you cannot edit cleanly. Package libraries work until you need behavior the API did not expose.",
      "dkit installs source into your project: services under lib/dkit, UI under your components tree, config you can read in git. Change the query, restyle the block, or swap a template — it is your code after add.",
    ],
    points: [
      "Editable TypeScript services (getBlogPosts, getPageBySlug, …)",
      "shadcn or minimal UI kits — customize in place",
      "No runtime dependency on a hosted dkit theme",
    ],
    nextHref: "/docs/services/",
    nextLabel: "Services you own",
  },
];
