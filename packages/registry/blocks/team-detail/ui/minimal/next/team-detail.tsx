import { getTeamMemberBySlug, teamMemberPhotoUrl } from "@/lib/dkit/team";
import { moduleBasePath } from "@/lib/dkit/config";

/** Minimal kit — semantic HTML profile page. */
export async function TeamDetail({
  slug,
  basePath = moduleBasePath("team", "/team"),
}: {
  slug: string;
  basePath?: string;
}) {
  const member = await getTeamMemberBySlug(slug);
  if (!member) {
    return (
      <section>
        <p>Team member not found</p>
        <p>
          <a href={basePath}>← Back to team</a>
        </p>
      </section>
    );
  }

  const photoUrl = teamMemberPhotoUrl(member);

  return (
    <article>
      <style>{`
        .dkit-team-detail {
          max-width: 40rem;
          margin: 0 auto;
        }
        .dkit-team-detail__back {
          display: inline-block;
          margin-bottom: 2rem;
        }
        .dkit-team-detail__header {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          padding-bottom: 2rem;
          border-bottom: 1px solid #ddd;
        }
        .dkit-team-detail__photo,
        .dkit-team-detail__initial {
          width: 8rem;
          height: 8rem;
          border-radius: 9999px;
          object-fit: cover;
          margin-bottom: 1.5rem;
        }
        .dkit-team-detail__initial {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #eee;
          font-size: 2rem;
          font-weight: 700;
        }
        .dkit-team-detail__header h1 {
          margin: 0;
          font-size: 2.25rem;
        }
        .dkit-team-detail__role {
          margin: 0.75rem 0 0;
          color: #0F766E;
        }
        .dkit-team-detail__email {
          margin: 0.75rem 0 0;
          font-size: 0.875rem;
        }
        .dkit-team-detail__bio {
          margin: 2rem 0 0;
          line-height: 1.6;
        }
      `}</style>

      <div className="dkit-team-detail">
        <a className="dkit-team-detail__back" href={basePath}>
          ← All team members
        </a>
        <header className="dkit-team-detail__header">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="dkit-team-detail__photo"
              src={photoUrl}
              alt=""
              width={128}
              height={128}
            />
          ) : (
            <span className="dkit-team-detail__initial">
              {member.name.charAt(0)}
            </span>
          )}
          <h1>{member.name}</h1>
          {member.role ? (
            <p className="dkit-team-detail__role">{member.role}</p>
          ) : null}
          {member.email ? (
            <p className="dkit-team-detail__email">
              <a href={`mailto:${member.email}`}>{member.email}</a>
            </p>
          ) : null}
        </header>
        {member.bio ? (
          <p className="dkit-team-detail__bio">{member.bio}</p>
        ) : null}
      </div>
    </article>
  );
}
