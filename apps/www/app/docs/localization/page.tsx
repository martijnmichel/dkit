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
  Lock,
  Plug,
  Workflow,
} from "lucide-react";

const TITLE = "Localization";
const DESCRIPTION =
  "Enable Directus content translations with dkit multilocales — same modules, locale-aware services, and a thin bridge to next-intl or i18next.";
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
          { id: "wiring", label: "How locale reaches UI" },
          { id: "services", label: "Services" },
          { id: "schema", label: "Schema & modules" },
          { id: "inbox", label: "Forms / inbox" },
          { id: "limits", label: "Limits" },
        ]}
      >
        <DocsSection id="overview" title="Overview" icon={Globe2}>
          <p>
            Multilocale is an <strong>install-time</strong> project setting. When
            it is on, the same module ids install Directus built-in content
            translations: a shared <code>languages</code> collection and{" "}
            <code>*_translations</code> tables for linguistic fields.
          </p>
          <p>
            Installed TypeScript services resolve a locale, query the matching
            translation rows, and <strong>flatten</strong> to the shapes your UI
            already uses (<code>post.title</code>, <code>page.body</code>, …).
            Blocks do not import next-intl or i18next.
          </p>
          <p>
            This is separate from Directus <em>admin UI labels</em> (field names
            in the dashboard). Those still expand from en-US catalogs at apply
            time and are unrelated to public site content.
          </p>
        </DocsSection>

        <DocsSection id="enable" title="Enable multilocales" icon={Plug}>
          <p>
            Turn it on during <code>dkit init</code> (interactive prompt) or with
            flags:
          </p>
          <pre className="code">{`npx @kurbo/dkit init --multilocale --locale-adapter next-intl \\
  --yes --url https://cms.example.com --token <token>`}</pre>
          <p>
            That writes to <code>dkit.json</code>:
          </p>
          <pre className="code">{`{
  "multilocale": true,
  "defaultLocale": "en-US",
  "localeAdapter": "next-intl"
}`}</pre>
          <p>
            Then install modules as usual. The first{" "}
            <code>dkit add</code> with multilocales ensures <code>languages</code>{" "}
            (seeded with <code>en-US</code> and <code>nl-NL</code> by default)
            before applying content schema overlays.
          </p>
          <pre className="code">{`npx @kurbo/dkit add blog --seed`}</pre>
          <p>
            Treat <code>multilocale</code> as <strong>locked</strong> after the
            first schema apply. Flipping it later without a migration leaves
            schema and services out of sync.
          </p>
        </DocsSection>

        <DocsSection id="adapters" title="Locale adapters" icon={Link2}>
          <p>
            The CLI generates editable{" "}
            <code>lib/dkit/locale.ts</code> with{" "}
            <code>getRequestLocale()</code>. Choose an adapter so content
            queries follow your app&apos;s i18n setup:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <code>none</code> — always return{" "}
              <code>defaultLocale</code> from config
            </li>
            <li>
              <code>next-intl</code> —{" "}
              <code>getLocale()</code> from{" "}
              <code>next-intl/server</code> (detected if the package is
              installed)
            </li>
            <li>
              <code>i18next</code> — stub with a TODO; wire cookie/header or your
              server locale helper
            </li>
            <li>
              <code>custom</code> — empty stub returning{" "}
              <code>defaultLocale</code> until you implement it
            </li>
          </ul>
          <p>
            Adapters only bridge <em>which content locale</em> Directus should
            return. Message catalogs for hard-coded UI chrome in blocks remain
            your app&apos;s responsibility (next-intl messages, etc.).
          </p>
        </DocsSection>

        <DocsSection id="wiring" title="How locale reaches UI" icon={Workflow}>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Your layout / <code>[locale]</code> segment already runs under the
              app i18n library.
            </li>
            <li>
              A dkit block calls <code>getBlogPosts()</code> (no locale prop
              required).
            </li>
            <li>
              The service calls{" "}
              <code>options.locale ?? getRequestLocale() ?? defaultLocale</code>.
            </li>
            <li>
              Directus returns the matching translation rows; the service
              flattens to <code>&#123; title, slug, body, … &#125;</code>.
            </li>
            <li>
              The block renders <code>post.title</code> unchanged.
            </li>
          </ol>
          <p>
            Optional override: pass <code>locale</code> into the service (or a
            block prop that forwards it) when you need an explicit code.
          </p>
        </DocsSection>

        <DocsSection id="services" title="Services API" icon={Boxes}>
          <p>
            Multilocale installs the same public helper names as single-locale
            projects. Options gain an optional <code>locale</code>:
          </p>
          <pre className="code">{`import { getBlogPosts, getBlogPostBySlug } from "@/lib/dkit/blog";

// Uses getRequestLocale() / defaultLocale
const posts = await getBlogPosts({ limit: 10 });

// Explicit
const post = await getBlogPostBySlug("over-ons", { locale: "nl-NL" });`}</pre>
          <p>
            See <a href="/docs/services/">Services</a> for the full helper list
            per module. Previews on module pages stay on normalized flat seed
            data — they demonstrate UI, not the translations schema.
          </p>
        </DocsSection>

        <DocsSection id="schema" title="Schema & modules" icon={Languages}>
          <p>
            Every module declares support in <code>module.json</code>:
          </p>
          <pre className="code">{`{
  "multilocale": {
    "supported": true,
    "mode": "translations"
  }
}`}</pre>
          <p>
            With project multilocales on, the CLI prefers overlay files (
            <code>snapshot.multilocale.json</code>,{" "}
            <code>lib.multilocale.ts</code>, …) when present.
          </p>
          <p>
            <strong>translations</strong> mode (blog, pages, page-builder,
            navigation, settings, faq, testimonials, projects, services, team):
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Parent keeps status, dates, media, relations, sort, proper nouns
              (person/company names where appropriate)
            </li>
            <li>
              Translations hold titles, bodies, labels, CTAs, soft copy, and{" "}
              <strong>slugs</strong> (SEO-local paths, unique per language)
            </li>
            <li>
              Page-builder keeps block <em>composition</em> on the parent page;
              each block type translates its own text fields
            </li>
          </ul>
          <p>
            <code>languages</code> is unprefixed even when you use a collection
            prefix (e.g. <code>dkit_posts</code> + <code>languages</code>).
          </p>
        </DocsSection>

        <DocsSection id="inbox" title="Forms / inbox" icon={Inbox}>
          <p>
            Contact and booking modules use{" "}
            <code>mode: &quot;submission-locale&quot;</code>. They do not get
            translation tables. Instead the submission row stores an optional{" "}
            <code>locale</code> string so editors know which language the visitor
            used. Form field labels in the UI stay in your Next app (or your
            i18n message files).
          </p>
        </DocsSection>

        <DocsSection id="limits" title="Limits (v1)" icon={Lock}>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              No automatic migration from an already-installed single-locale
              schema — enable multilocales on a fresh (or staging) Directus when
              possible
            </li>
            <li>
              dkit does not scaffold <code>/[locale]/…</code> route trees yet;
              use your i18n library&apos;s routing and the locale adapter
            </li>
            <li>
              Hard-coded chrome in blocks (section eyebrows, empty states) is
              not wired to message catalogs in v1
            </li>
            <li>
              <code>dkit doctor</code> warns if multilocales is on but{" "}
              <code>lib/dkit/locale.ts</code> or the languages map is missing
            </li>
          </ul>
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
