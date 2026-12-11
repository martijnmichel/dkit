export type ProductCardProps = {
  href: string;
  title: string;
  summary?: string | null;
  priceText?: string | null;
  imageUrl?: string | null;
  categoryName?: string | null;
  className?: string;
};

export function ProductCard({
  href,
  title,
  summary,
  priceText,
  imageUrl,
  categoryName,
  className,
}: ProductCardProps) {
  return (
    <article className={["dkit-product-card", className].filter(Boolean).join(" ")}>
      <style>{`
        .dkit-product-card {
          border: 1px solid var(--dkit-border, #ddd);
          border-radius: 0.5rem;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          height: 100%;
        }
        .dkit-product-card a {
          color: inherit;
          text-decoration: none;
        }
        .dkit-product-card__media {
          display: block;
        }
        .dkit-product-card__media img {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 10;
          object-fit: cover;
        }
        .dkit-product-card__placeholder {
          width: 100%;
          aspect-ratio: 16 / 10;
          background: var(--dkit-muted-bg, #f5f5f5);
        }
        .dkit-product-card__body {
          padding: 1rem;
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .dkit-product-card__category {
          margin: 0 0 0.25rem;
          font-size: 0.75rem;
          color: var(--dkit-muted, #888);
        }
        .dkit-product-card__title {
          margin: 0 0 0.25rem;
          font-size: 1.125rem;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .dkit-product-card__price {
          margin: 0.25rem 0;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-accent, #0F766E);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .dkit-product-card__summary {
          margin: 0.5rem 0 0;
          flex: 1;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .dkit-product-card__link {
          margin-top: 0.75rem;
          font-size: 0.875rem;
          font-weight: 500;
          color: var(--dkit-accent, #0F766E);
        }
      `}</style>
      <a href={href} className="dkit-product-card__media">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" />
        ) : (
          <div className="dkit-product-card__placeholder" />
        )}
      </a>
      <div className="dkit-product-card__body">
        {categoryName ? (
          <p className="dkit-product-card__category">{categoryName}</p>
        ) : null}
        <h2 className="dkit-product-card__title">
          <a href={href}>{title}</a>
        </h2>
        {priceText ? (
          <p className="dkit-product-card__price">{priceText}</p>
        ) : null}
        {summary ? (
          <p className="dkit-product-card__summary">{summary}</p>
        ) : null}
        <p className="dkit-product-card__link">
          <a href={href}>View product →</a>
        </p>
      </div>
    </article>
  );
}
