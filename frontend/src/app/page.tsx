import Link from "next/link";
import { LiveBoard } from "@/components/live/LiveBoard";
import { getCurrentCompetition, loadLive } from "@/lib/data";

// Toujours rendu à la demande : le premier affichage contient le classement à jour,
// puis le composant client prend le relais en temps réel.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const competition = await getCurrentCompetition();
  const live = competition ? await loadLive(competition.id) : null;

  if (!live) {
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

  return <LiveBoard initial={live.snapshot} />;
}
