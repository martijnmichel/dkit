import { getTeamMemberBySlug, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { moduleHref } from "@/lib/dkit/paths";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function TeamDetail({
  slug,
}: {
  slug: string;
}) {
  const basePath = await moduleHref("team");
  const member = await getTeamMemberBySlug(slug);
  if (!member) {
    return (
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
      <div className="dkit-shell--narrow mx-auto">
        <p className="font-heading text-2xl font-semibold text-foreground">
          Team member not found
        </p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to team
        </a>
      </div>
    </div>
    );
  }

  const photoUrl = teamMemberPhotoUrl(member);

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <a
        href={basePath}
        className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
      >
        ← All team members
      </a>

      <header className="flex flex-col items-center border-b border-border pb-10 text-center">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt=""
            className="mb-6 h-32 w-32 rounded-full object-cover ring-2 ring-border"
          />
        ) : (
          <span className="mb-6 flex h-32 w-32 items-center justify-center rounded-full bg-muted text-4xl font-semibold text-muted-foreground">
            {member.name.charAt(0)}
          </span>
        )}
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {member.name}
        </h1>
        {member.role ? (
          <p className="mt-3 text-lg text-primary">{member.role}</p>
        ) : null}
        {member.email ? (
          <a
            href={`mailto:${member.email}`}
            className="mt-3 text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            {member.email}
          </a>
        ) : null}
      </header>

      {member.bio ? (
        <p className="mt-10 text-base leading-relaxed text-muted-foreground">
          {member.bio}
        </p>
      ) : null}
    </div>
    </article>
  );
}
