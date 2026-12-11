import { listDocsGuides, loadDocsGuide } from "@/lib/docs-content";
import { SITE } from "@/lib/seo";
import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return listDocsGuides().map((g) => ({ slug: g.slug }));
}

export async function generateImageMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = loadDocsGuide(slug);
  return [
    {
      id: "og",
      alt: `${guide.title} — ${SITE.name}`,
      size,
      contentType,
    },
  ];
}

export default async function GuideOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = loadDocsGuide(slug);
  const title = guide.heading ?? guide.title;
  const description =
    guide.description.length > 140
      ? `${guide.description.slice(0, 137)}…`
      : guide.description;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#0a0a0a",
          color: "#fafafa",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 56,
              height: 42,
              background: "#00c769",
              borderRadius: 10,
              transform: "skewX(-12deg)",
            }}
          />
          <div
            style={{
              fontSize: 36,
              fontWeight: 700,
              letterSpacing: "-0.03em",
            }}
          >
            {SITE.name}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 54,
              fontWeight: 650,
              letterSpacing: "-0.04em",
              lineHeight: 1.12,
              maxWidth: 980,
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 26,
              color: "#a3a3a3",
              maxWidth: 900,
              lineHeight: 1.35,
            }}
          >
            {description}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            color: "#737373",
            fontSize: 22,
          }}
        >
          <span>dkit.run/docs/{slug}</span>
          <span style={{ color: "#00c769" }}>Directus</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
