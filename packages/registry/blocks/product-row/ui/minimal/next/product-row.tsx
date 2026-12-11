export type ProductRowProps = {
  href: string;
  title: string;
  summary?: string | null;
  priceText?: string | null;
  imageUrl?: string | null;
  categoryName?: string | null;
  index?: number;
  className?: string;
};

export function ProductRow({
  href,
  title,
  summary,
  priceText,
  imageUrl,
  categoryName,
  className,
}: ProductRowProps) {
  return (
    <div className={["dkit-product-row", className].filter(Boolean).join(" ")}>
      <style>{`
        .dkit-product-row {
          display: flex;
          gap: 1rem;
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-product-row:last-child {
          border-bottom: 0;
        }
        .dkit-product-row__thumb {
          flex: 0 0 auto;
          width: 4rem;
          height: 4rem;
          object-fit: cover;
        }
        .dkit-product-row__body {
          min-width: 0;
          flex: 1;
        }
        .dkit-product-row__title {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .dkit-product-row__title a {
          color: inherit;
          text-decoration: none;
        }
        .dkit-product-row__category {
          margin: 0.25rem 0 0;
          font-size: 0.75rem;
          color: var(--dkit-muted, #888);
        }
        .dkit-product-row__price {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-accent, #0F766E);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .dkit-product-row__summary {
          margin: 0.5rem 0 0;
          color: var(--dkit-muted, #555);
        }
      `}</style>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="dkit-product-row__thumb"
          src={imageUrl}
          alt=""
          width={64}
          height={64}
        />
      ) : null}
      <div className="dkit-product-row__body">
        <h2 className="dkit-product-row__title">
          <a href={href}>{title}</a>
        </h2>
        {categoryName ? (
          <p className="dkit-product-row__category">{categoryName}</p>
        ) : null}
        {priceText ? (
          <p className="dkit-product-row__price">{priceText}</p>
        ) : null}
        {summary ? (
          <p className="dkit-product-row__summary">{summary}</p>
        ) : null}
      </div>
    </div>
  );
}
