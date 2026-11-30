import { getTeamMembers, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { moduleHref } from "@/lib/dkit/paths";

/** Minimal kit — stacked list (shared type primitives). */
export async function TeamList() {
  const members = await getTeamMembers();
  const hrefById = Object.fromEntries(
    await Promise.all(
      members.map(async (member) => [member.id, await moduleHref("team", member.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-team-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-team-list > li {
          display: flex;
          gap: 1rem;
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-team-list > li:last-child {
          border-bottom: 0;
        }
        .dkit-team-list__photo,
        .dkit-team-list__initial {
          flex: 0 0 auto;
          width: 4rem;
          height: 4rem;
          border-radius: 9999px;
          object-fit: cover;
        }
        .dkit-team-list__initial {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #eee;
          font-weight: 700;
          font-size: 1.25rem;
        }
        .dkit-team-list__body {
          min-width: 0;
          flex: 1;
        }
        .dkit-team-list__name {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .dkit-team-list__role {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-team-list__bio {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
      `}</style>

      <header>
        <p className="dkit-label">Our team</p>
        <h1 className="dkit-headline">Team</h1>
      </header>

      {members.length === 0 ? (
        <p>No team members yet.</p>
      ) : (
        <ul className="dkit-team-list">
          {members.map((member) => {
            const photoUrl = teamMemberPhotoUrl(member);
            return (
              <li key={member.id}>
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="dkit-team-list__photo"
                    src={photoUrl}
                    alt=""
                    width={64}
                    height={64}
                  />
                ) : (
                  <span className="dkit-team-list__initial">
                    {member.name.charAt(0)}
                  </span>
                )}
                <div className="dkit-team-list__body">
                  <h2 className="dkit-team-list__name">
                    <a href={hrefById[member.id]!}>
                      {member.name}
                    </a>
                  </h2>
                  {member.role ? (
                    <p className="dkit-team-list__role">{member.role}</p>
                  ) : null}
                  {member.bio ? (
                    <p className="dkit-team-list__bio">{member.bio}</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
