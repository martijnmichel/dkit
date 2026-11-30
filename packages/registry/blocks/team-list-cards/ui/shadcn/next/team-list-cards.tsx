import { getTeamMembers, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { moduleHref } from "@/lib/dkit/paths";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Uses your project's shadcn/ui components. */
export async function TeamListCards() {
  const members = await getTeamMembers();
  const hrefById = Object.fromEntries(
    await Promise.all(
      members.map(async (member) => [member.id, await moduleHref("team", member.slug)] as const),
    ),
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">
      <header className="mb-12 text-center">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Our team
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Meet the people behind the product
        </h2>
      </header>

      {members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No team members yet.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const photoUrl = teamMemberPhotoUrl(member);
            return (
              <a
                key={member.id}
                href={hrefById[member.id]!}
                className="group block no-underline transition hover:-translate-y-0.5"
              >
                <Card className="h-full text-center shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
                  <CardHeader className="justify-items-center text-center">
                    {photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photoUrl}
                        alt=""
                        className="mb-2 h-24 w-24 rounded-full object-cover ring-2 ring-border"
                      />
                    ) : (
                      <span className="mb-2 flex h-24 w-24 items-center justify-center rounded-full bg-muted text-2xl font-semibold text-muted-foreground">
                        {member.name.charAt(0)}
                      </span>
                    )}
                    <CardTitle className="text-lg transition-colors group-hover:text-primary">
                      {member.name}
                    </CardTitle>
                    {member.role ? (
                      <CardDescription className="text-primary">
                        {member.role}
                      </CardDescription>
                    ) : null}
                  </CardHeader>
                  {member.bio ? (
                    <CardContent>
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {member.bio}
                      </p>
                    </CardContent>
                  ) : null}
                </Card>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
