import Link from "next/link";
import { LiveBoard } from "@/components/live/LiveBoard";
import { getCurrentCompetition, reader } from "@/lib/data";
import { buildSnapshot } from "@/lib/domain/snapshot";

// Toujours rendu à la demande : le premier affichage contient le classement à jour,
// puis le composant client prend le relais en temps réel.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const competition = await getCurrentCompetition();
  const data = competition ? await reader.getCompetitionData(competition.id) : null;

  if (!data) {
    return (
      <>
        <h1>Classement en direct</h1>
        <p>Aucune compétition n&apos;est en cours.</p>
        <p>
          Créez une compétition dans Supabase, ou ajoutez des équipes depuis la{" "}
          <Link href="/admin">gestion des équipes</Link>.
        </p>
      </>
    );
  }

  return <LiveBoard initial={buildSnapshot(data)} />;
}
