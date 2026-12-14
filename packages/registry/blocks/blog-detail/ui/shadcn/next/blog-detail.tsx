import {
  authorAvatarUrl,
  authorName,
  featuredImageUrl,
  getBlogPostBySlug,
} from "@/lib/dkit/blog";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function BlogDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("blog");
  const post = await getBlogPostBySlug(slug);
  if (!post) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">Post not found</p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to blog
        </a>
      </div>
    </div>
    );
  }

  const name = authorName(post);
  const avatar = authorAvatarUrl(post);
  const categories = post.categories ?? [];
  const imageUrl = featuredImageUrl(post);

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <a
        href={basePath}
        className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
      >
        ← All posts
      </a>

      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="mb-10 aspect-[16/9] w-full rounded-xl object-cover ring-1 ring-border"
        />
      ) : null}

      <header className="border-b border-border pb-10">
        {categories.length > 0 ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {categories.map((c) => (
              <Badge key={c.id} variant="secondary">
                {c.title ?? c.slug}
              </Badge>
            ))}
          </div>
        ) : null}
        <h1 className="font-heading text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
          {post.title}
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {name ? (
            <span className="inline-flex items-center gap-2 font-medium text-foreground">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatar}
                  alt=""
                  className="h-7 w-7 rounded-full object-cover ring-1 ring-border"
                />
              ) : null}
              {name}
            </span>
          ) : null}
          {name && post.published_at ? <span aria-hidden>·</span> : null}
          {post.published_at ? (
            <time dateTime={post.published_at}>
              {new Date(post.published_at).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </time>
          ) : null}
        </div>
      </header>

      {post.body ? (
        <div
          className="dkit-prose mt-10"
          dangerouslySetInnerHTML={{ __html: post.body }}
        />
      ) : null}
    </div>
    </article>
  );
}
