import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DeleteTeam, TeamForm } from "@/components/admin/forms";
import { getSession } from "@/lib/admin/auth";
import { reader } from "@/lib/data";

export const metadata: Metadata = { title: "Modifier une équipe" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditTeamPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) redirect("/admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const competitionId = await reader.getTeamCompetitionId(id);
  const data = competitionId ? await reader.getCompetitionData(competitionId) : null;
  const team = data?.teams.find((t) => t.id === id);
  if (!data || !team) notFound();

  const hasHistory = data.events.some((e) => e.teamId === id) || data.teamBadges.some((b) => b.teamId === id);

  return (
    <>
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm">
        <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
          <li>
            <Link href="/admin">Gestion des équipes</Link>
            <span aria-hidden="true"> ›</span>
          </li>
          <li aria-current="page">{team.name}</li>
        </ol>
      </nav>
      <h1>Modifier « {team.name} »</h1>
      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="infos-titre" className="panel">
          <h2 id="infos-titre" className="mt-0">
            Informations
          </h2>
          <TeamForm mode="edit" team={{ id: team.id, name: team.name, color: team.color, status: team.status }} />
        </section>
        <section aria-labelledby="suppression-titre" className="panel self-start">
          <h2 id="suppression-titre" className="mt-0">
            Retirer l&apos;équipe
          </h2>
          {hasHistory ? (
            <p>
              Cette équipe a un historique de points ou de badges. Le journal des points est définitif : elle ne peut pas être
              supprimée. Pour la retirer du classement, passez son statut à <strong>Inactive</strong> ou{" "}
              <strong>Disqualifiée</strong> dans le formulaire.
            </p>
          ) : (
            <>
              <p>L&apos;équipe n&apos;a encore aucun point : elle peut être supprimée définitivement.</p>
              <DeleteTeam teamId={team.id} teamName={team.name} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
