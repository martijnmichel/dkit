import { CodeBlock } from "@/components/code-block";
import { DocsPage, DocsSection } from "@/components/docs-page";
import { JsonLd } from "@/components/json-ld";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import {
  Boxes,
  Globe2,
  Inbox,
  Languages,
  Link2,
  Plug,
  Workflow,
} from "lucide-react";

const TITLE = "Localization";
const DESCRIPTION =
  "Serve Directus content in multiple languages. Enable multilocales once, install the same modules, and let services resolve the active locale for your Next.js app.";
const PATH = "/docs/localization/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default function LocalizationPage() {
  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: TITLE, path: PATH },
          ]),
        ]}
      />
      <DocsPage
        title="Localization"
        description={DESCRIPTION}
        icon={Languages}
        toc={[
          { id: "overview", label: "Overview" },
          { id: "enable", label: "Enable" },
          { id: "adapters", label: "Locale adapters" },
          { id: "wiring", label: "How it works" },
          { id: "services", label: "Services" },
          { id: "directus", label: "In Directus" },
          { id: "forms", label: "Forms" },
          { id: "routing", label: "Routing" },
        ]}
      >
        <DocsSection id="overview" title="Overview" icon={Globe2}>
          <p>
            Multilocale turns on Directus{" "}
            <strong>content translations</strong> for modules you install: a
            shared <code>languages</code> collection plus translation fields on
            posts, pages, navigation labels, and similar copy.
          </p>
          <p>
            Your installed helpers (
            <code>getBlogPosts</code>, <code>getPageBySlug</code>, …) pick the
            active locale, load the matching translation, and return the same
            flat shape your UI already expects —{" "}
            <code>post.title</code>, <code>page.body</code>, and so on. Blocks
            do not depend on next-intl or i18next.
          </p>
          <p>
            <strong>Default:</strong> an item only appears in a locale when that
            language has a real translation (for posts/pages: title and slug).
            English-only posts stay off the Dutch list — no empty cards, no
            English body under a Dutch URL. Add the Dutch translation when you
            are ready for it to show.
          </p>
          <p>
            This is only about <em>published content</em>. It is not the same as
            translating Directus admin field labels in the dashboard.
          </p>
        </DocsSection>

        <DocsSection id="enable" title="Enable multilocales" icon={Plug}>
          <p>
            Choose multilocales during <code>dkit init</code>, or pass flags:
          </p>
          <CodeBlock>{`npx @kurbo/dkit init --multilocale --locale-adapter next-intl \\
  --default-locale en --locales en,nl,de \\
  --yes --url https://cms.example.com --token <token>`}</CodeBlock>
          <p>
            Your <code>dkit.json</code> owns the content locale catalog:
          </p>
          <CodeBlock>{`{
  "multilocale": true,
  "defaultLocale": "en",
  "locales": ["en", "nl", "de"],
  "localeAdapter": "next-intl",
  "localeFolder": "[locale]"
}`}</CodeBlock>
          <p>
            Init prefills <code>locales</code> from (in order):{" "}
            <code>--locales</code>, existing Directus <code>languages</code>{" "}
            rows, next-intl <code>i18n/routing.ts</code>, or the prompt /
            <code>defaultLocale</code>. You can edit the codes before they are
            written. Adapters only resolve the request locale at runtime — they
            are not the language catalog.
          </p>
          <p>
            <code>localeFolder</code> tells the CLI to scaffold pages under{" "}
            <code>app/[locale]/…</code> (override or set to{" "}
            <code>&quot;&quot;</code> to disable). Without a matching root{" "}
            <code>&lt;html&gt;</code> layout, routes outside that segment will
            fail in Next.js.
          </p>
          <p>
            Then add modules as usual. The first install creates the{" "}
            <code>languages</code> collection and seeds rows from{" "}
            <code>dkit.json</code> <code>locales</code> when the table is empty
            (or when you pass <code>--seed</code>). Module demo seed lands in{" "}
            <code>defaultLocale</code> only — other locales stay empty until
            editors translate. Missing translation ⇒ that locale hides the item
            (no fallback copy under the wrong URL):
          </p>
          <CodeBlock>{`npx @kurbo/dkit add blog --seed`}</CodeBlock>
          <p>
            Set <code>multilocale</code> before you apply schema. Changing it
            later on an existing Directus project needs a manual migration — dkit
            does not convert a single-locale install automatically.
          </p>
        </DocsSection>

        <DocsSection id="adapters" title="Locale adapters" icon={Link2}>
          <p>
            Init also writes <code>lib/dkit/locale.ts</code> (
            <code>getRequestLocale()</code>) and{" "}
            <code>lib/dkit/i18n.ts</code> (shared helpers such as{" "}
            <code>resolveLocale</code>, <code>pickTranslation</code>,{" "}
            <code>requireLocaleTranslation</code>, and{" "}
            <code>requireLocaleTranslationBySlug</code>). Pick an adapter so
            content queries follow your app:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <code>none</code> — always use <code>defaultLocale</code>
            </li>
            <li>
              <code>next-intl</code> —{" "}
              <code>getLocale()</code> from{" "}
              <code>next-intl/server</code>. On Next.js below 16.3,{" "}
              <code>dkit add</code> also emits{" "}
              <code>setRequestLocale</code> in scaffolded pages; on Next.js
              16.3+, that call is omitted — configure locale via{" "}
              <code>next/root-params</code> in your{" "}
              <code>i18n/request.ts</code> (see next-intl docs).
            </li>
            <li>
              <code>i18next</code> — start from the generated stub and return
              your request locale (cookie, header, or framework helper)
            </li>
            <li>
              <code>custom</code> — same stub pattern; implement{" "}
              <code>getRequestLocale</code> however you like
            </li>
          </ul>
          <p>
            The adapter only answers “which Directus language code?”. App UI
            strings (nav chrome, buttons outside CMS content) still live in your
            own message files if you use next-intl or similar.
          </p>
        </DocsSection>

        <DocsSection id="wiring" title="How it works" icon={Workflow}>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Your Next.js layout (or <code>[locale]</code> segment) sets the
              active locale via your i18n library.
            </li>
            <li>
              A dkit block calls <code>getBlogPosts()</code> — no locale prop
              required.
            </li>
            <li>
              Services call <code>resolveLocale()</code> from{" "}
              <code>@/lib/dkit/i18n</code> — explicit{" "}
              <code>options.locale</code>, then{" "}
              <code>getRequestLocale()</code>, then{" "}
              <code>defaultLocale</code>.
            </li>
            <li>
              Directus returns the translation for that language code; the
              helper flattens it to <code>title</code>, <code>slug</code>,{" "}
              <code>body</code>, …
            </li>
            <li>
              The block renders <code>post.title</code> as usual.
            </li>
          </ol>
          <p>
            Pass <code>locale</code> explicitly when you need to override the
            request locale for a single call.
          </p>
        </DocsSection>

        <DocsSection id="services" title="Services" icon={Boxes}>
          <p>
            Helpers keep the same names as a single-locale project. List and
            detail options accept an optional <code>locale</code>:
          </p>
          <CodeBlock>{`import { getBlogPosts, getBlogPostBySlug } from "@/lib/dkit/blog";

const posts = await getBlogPosts({ limit: 10 });

const post = await getBlogPostBySlug("over-ons", { locale: "nl-NL" });`}</CodeBlock>
          <p>
            Full helper lists: <a href="/docs/services/">Services</a>.
          </p>
        </DocsSection>

        <DocsSection id="directus" title="In Directus" icon={Languages}>
          <p>
            After install you edit content per language in the Directus
            Translations interface. Shared fields stay on the item (status,
            publish date, images, relations). Titles, bodies, labels, CTAs, and
            slugs live on each language row.
          </p>
          <p>
            Publish the parent once; ship each language when the translation is
            ready. Until a locale has title + slug (or the equivalent required
            fields for that module), public helpers omit that item for that
            locale. Site settings fall back to your{" "}
            <code>defaultLocale</code> brand strings so the chrome does not go
            blank.
          </p>
          <p>
            Slugs are per language, so <code>/en/about-us</code> and{" "}
            <code>/nl/over-ons</code> can point at the same page. Language rows
            come from <code>dkit.json</code> <code>locales</code> — add codes
            there (and re-run with <code>--seed</code> if needed) so editors can
            translate into every locale. The <code>languages</code> collection is
            not prefixed even if your other collections use a prefix (for
            example <code>dkit_posts</code>).
          </p>
          <p>
            Content modules that support translations include blog, pages,
            page-builder, navigation, settings, faq, menu, testimonials,
            projects, services, team, locations, and careers.
          </p>
        </DocsSection>

        <DocsSection id="forms" title="Forms" icon={Inbox}>
          <p>
            Contact and booking submissions are visitor input, not CMS copy.
            With multilocales enabled, each submission can store a{" "}
            <code>locale</code> so you know which language the form was filled
            in. Labels and validation messages for the form UI stay in your Next
            app.
          </p>
        </DocsSection>

        <DocsSection id="routing" title="Routing" icon={Link2}>
          <p>
            Use your i18n library for locale-prefixed routes (
            <code>/en/…</code>, <code>/nl/…</code>, and so on — matching your{" "}
            <code>locales</code>). Point the locale adapter at that library so
            dkit services see the same code Directus uses in{" "}
            <code>languages.code</code>.
          </p>
          <p>
            <code>dkit doctor</code> checks that multilocales is configured and
            that <code>lib/dkit/locale.ts</code> and{" "}
            <code>lib/dkit/i18n.ts</code> are present.
          </p>
          <p>
            Related: <a href="/docs/getting-started/">Getting started</a>,{" "}
            <a href="/docs/cli/">CLI</a>,{" "}
            <a href="/docs/services/">Services</a>.
          </p>
        </DocsSection>
      </DocsPage>
    </>
  );
}
