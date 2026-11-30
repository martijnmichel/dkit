import { getTeamMembers, teamMemberPhotoUrl } from "@/lib/dkit/team";

/** Styled with shadcn theme tokens — inherits your app theme (Next shadcn/ui). */
export async function TeamList() {
  const members = await getTeamMembers();

  return (
    <div className="relative mx-auto max-w-5xl px-6 py-16 sm:py-20">
      <header className="mb-12 text-center">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Our team
        </p>
        <h2 className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
          Meet the people behind the product
        </h2>
      </header>

      {members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No team members yet.
        </p>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const photoUrl = teamMemberPhotoUrl(member);
            return (
              <div
                key={member.id}
                className="flex flex-col items-center rounded-xl border border-border bg-card p-6 text-center"
              >
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoUrl}
                    alt=""
                    className="mb-4 h-24 w-24 rounded-full object-cover ring-2 ring-border"
                  />
                ) : (
                  <span className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-muted text-2xl font-semibold text-muted-foreground">
                    {member.name.charAt(0)}
                  </span>
                )}
                <h3 className="text-lg font-semibold text-foreground">
                  {member.name}
                </h3>
                {member.role ? (
                  <p className="mt-1 text-sm text-primary">{member.role}</p>
                ) : null}
                {member.bio ? (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                    {member.bio}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
