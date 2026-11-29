import Link from "next/link";
import { getPublicClient } from "@/lib/db/client";
import { listCompetitions } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });

export default async function HomePage() {
  const competitions = await listCompetitions(getPublicClient());

  return (
    <>
      <h1>Podium de concours</h1>
      {competitions.length === 0 ? (
        <p className="muted">Aucune compétition pour le moment.</p>
      ) : (
        <ul className="competition-list" aria-label="Compétitions">
          {competitions.map((c) => (
            <li key={c.id} className="card">
              <Link href={`/classement/${c.slug}`}>
                Classement : {c.name}
                <span className="muted" style={{ display: "block", fontWeight: 400 }}>
                  Du {dateFormat.format(new Date(c.starts_at))} au {dateFormat.format(new Date(c.ends_at))}
                  {c.is_frozen ? " — classement gelé" : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
