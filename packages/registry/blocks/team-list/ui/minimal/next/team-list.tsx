import { getTeamMembers, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { joinModulePath, moduleBasePath } from "@/lib/dkit/config";

/** Minimal kit — semantic HTML + small inlined layout CSS (no Tailwind). */
export async function TeamList({
  basePath = moduleBasePath("team", "/team"),
}: {
  basePath?: string;
}) {
  const members = await getTeamMembers();

  return (
    <section>
      <style>{`
        .dkit-team-header {
          text-align: center;
          margin-bottom: 2rem;
        }
        .dkit-team-header h2 {
          margin: 0;
          font-size: 1.75rem;
        }
        .dkit-team-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
          gap: 2rem;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-team-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          border: 1px solid #ddd;
          border-radius: 0.75rem;
          padding: 1.5rem;
          color: inherit;
          text-decoration: none;
        }
        .dkit-team-card:hover {
          border-color: #999;
        }
        .dkit-team-photo {
          width: 6rem;
          height: 6rem;
          border-radius: 9999px;
          object-fit: cover;
          margin-bottom: 1rem;
        }
        .dkit-team-initial {
          width: 6rem;
          height: 6rem;
          border-radius: 9999px;
          background: #eee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 1.5rem;
          margin-bottom: 1rem;
        }
        .dkit-team-name {
          margin: 0;
          font-size: 1.125rem;
        }
        .dkit-team-role {
          margin: 0.25rem 0 0;
          font-size: 0.875rem;
          color: #0F766E;
        }
        .dkit-team-bio {
          margin: 0.75rem 0 0;
          font-size: 0.875rem;
          color: #666;
          line-height: 1.5;
        }
      `}</style>

      <div className="dkit-team-header">
        <h2>Meet the people behind the product</h2>
      </div>

      {members.length === 0 ? (
        <p>No team members yet.</p>
      ) : (
        <ul className="dkit-team-grid">
          {members.map((member) => {
            const photoUrl = teamMemberPhotoUrl(member);
            return (
              <li key={member.id}>
                <a
                  href={joinModulePath(basePath, member.slug)}
                  className="dkit-team-card"
                >
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-team-photo"
                      src={photoUrl}
                      alt=""
                      width={96}
                      height={96}
                    />
                  ) : (
                    <span className="dkit-team-initial">
                      {member.name.charAt(0)}
                    </span>
                  )}
                  <h3 className="dkit-team-name">{member.name}</h3>
                  {member.role ? (
                    <p className="dkit-team-role">{member.role}</p>
                  ) : null}
                  {member.bio ? (
                    <p className="dkit-team-bio">{member.bio}</p>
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
