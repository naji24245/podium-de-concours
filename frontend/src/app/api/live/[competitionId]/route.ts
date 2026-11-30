/** Instantané du classement (JSON), relu par le navigateur à chaque notification temps réel. */
import { NextResponse } from "next/server";
import { loadLive } from "@/lib/data";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: Request, { params }: { params: Promise<{ competitionId: string }> }) {
  const { competitionId } = await params;
  if (!UUID.test(competitionId)) {
    return NextResponse.json({ error: "Identifiant de compétition invalide." }, { status: 400 });
  }
  try {
    const live = await loadLive(competitionId);
    if (!live) return NextResponse.json({ error: "Compétition introuvable." }, { status: 404 });
    return NextResponse.json(live.snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Lecture du classement impossible." }, { status: 503 });
  }
}
