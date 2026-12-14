import { getTeamMembers, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { moduleHref } from "@/lib/dkit/paths";

export async function TeamList() {
  const members = await getTeamMembers();
  const hrefById = Object.fromEntries(
    await Promise.all(
      members.map(async (member) => [member.id, await moduleHref("team", member.slug)] as const),
    ),
  );

  return (
    <div className="relative container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Our team
        </p>
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Team
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Meet the people behind the product.
        </p>
      </header>

      {members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No team members yet.
        </p>
      ) : (
        <ul className="space-y-1">
          {members.map((member) => {
            const photoUrl = teamMemberPhotoUrl(member);
            return (
              <li key={member.id}>
                <a
                  href={hrefById[member.id]!}
                  className="group flex gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60"
                >
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl}
                      alt=""
                      className="mt-0.5 h-16 w-16 shrink-0 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="mt-0.5 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-semibold text-muted-foreground ring-1 ring-border">
                      {member.name.charAt(0)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="font-heading block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {member.name}
                    </span>
                    {member.bio ? (
                      <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                        {member.bio}
                      </span>
                    ) : null}
                    <span className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      {member.role ? <span>{member.role}</span> : null}
                      <span className="ml-auto text-primary opacity-0 transition group-hover:opacity-100">
                        View →
                      </span>
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </div>
  );
}
