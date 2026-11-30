import { getTeamMembers, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { moduleHref } from "@/lib/dkit/paths";

/** Minimal kit — uses shared .dkit-card / type primitives. */
export async function TeamListCards() {
  const members = await getTeamMembers();
  const hrefById = Object.fromEntries(
    await Promise.all(
      members.map(async (member) => [member.id, await moduleHref("team", member.slug)] as const),
    ),
  );

  return (
    <section>
      <style>{`
        .dkit-team-cards-header {
          text-align: center;
          margin-bottom: 2rem;
        }
        .dkit-team-cards {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          gap: 2rem;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-team-cards .dkit-card {
          align-items: center;
          text-align: center;
        }
        .dkit-team-cards__photo,
        .dkit-team-cards__initial {
          width: 6rem;
          height: 6rem;
          border-radius: 9999px;
          object-fit: cover;
          margin-bottom: 1rem;
        }
        .dkit-team-cards__initial {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #eee;
          font-weight: 700;
          font-size: 1.5rem;
        }
        .dkit-team-cards__name {
          margin: 0;
          font-size: 1.125rem;
        }
        .dkit-team-cards__role {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-team-cards__bio {
          margin: 0.75rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #666);
          line-height: 1.5;
        }
      `}</style>

      <div className="dkit-team-cards-header">
        <p className="dkit-label">Our team</p>
        <h2 className="dkit-headline">Meet the people behind the product</h2>
      </div>

      {members.length === 0 ? (
        <p>No team members yet.</p>
      ) : (
        <ul className="dkit-team-cards">
          {members.map((member) => {
            const photoUrl = teamMemberPhotoUrl(member);
            return (
              <li key={member.id}>
                <a
                  href={hrefById[member.id]!}
                  className="dkit-card"
                >
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-team-cards__photo"
                      src={photoUrl}
                      alt=""
                      width={96}
                      height={96}
                    />
                  ) : (
                    <span className="dkit-team-cards__initial">
                      {member.name.charAt(0)}
                    </span>
                  )}
                  <h3 className="dkit-team-cards__name">{member.name}</h3>
                  {member.role ? (
                    <p className="dkit-team-cards__role">{member.role}</p>
                  ) : null}
                  {member.bio ? (
                    <p className="dkit-team-cards__bio">{member.bio}</p>
                  ) : null}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
