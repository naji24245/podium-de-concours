import type { Metadata } from "next";
import { Gauge, LogIn, Pencil, Sparkles, Target, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { DeletedNotice } from "@/components/admin/DeletedNotice";
import { PageStage } from "@/components/PageStage";
import { AdjustmentForm, LoginForm, LogoutButton, ProgressForm, ScoreForm, TeamForm, type Option } from "@/components/admin/forms";
import { TeamAvatar } from "@/components/TeamAvatar";
import { adminPassword, DEMO_PASSWORD, getSession } from "@/lib/admin/auth";
import { canWrite, getCurrentCompetition, reader } from "@/lib/data";
import { formatNumber, TEAM_STATUS_LABEL } from "@/lib/domain/format";
import type { Challenge } from "@/lib/domain/types";
import { isDemoMode } from "@/lib/env";
import { logoutAction } from "./actions";

export const metadata: Metadata = { title: "Gestion des équipes" };
export const dynamic = "force-dynamic";

/** Défis proposés dans les formulaires : ceux qui sont fermés restent visibles mais inactifs. */
function challengeOptions(list: Challenge[], now = Date.now()): Option[] {
  return list.map((c) => {
    const open = Date.parse(c.opensAt) <= now && now <= Date.parse(c.closesAt);
    return {
      value: c.id,
      label: `${c.position}. ${c.title} (${formatNumber(c.maxPoints)} points max.)${open ? "" : " — fermé"}`,
      disabled: !open,
    };
  });
}

type Props = { searchParams: Promise<{ supprimee?: string }> };

export default async function AdminPage({ searchParams }: Props) {
  if (!adminPassword()) {
    return (
      <>
        <PageStage title="Gestion des équipes" />
        <div className="container mt-8">
          <p className="notice notice--error">
            La gestion est désactivée : définissez la variable d&apos;environnement <code>ADMIN_PASSWORD</code> sur le serveur.
          </p>
        </div>
      </>
    );
  }

  const session = await getSession();
  if (!session) {
    return (
      <>
        <PageStage
          title="Gestion des équipes"
          intro="Cet espace est réservé au jury et aux organisateurs. Connectez-vous pour enregistrer des scores et gérer les équipes."
        />
        <div className="container mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
          <section aria-labelledby="connexion-titre" className="panel">
            <h2 id="connexion-titre" className="panel__title">
              <LogIn aria-hidden="true" focusable="false" />
              Connexion
            </h2>
            <LoginForm demoPassword={isDemoMode && !process.env.ADMIN_PASSWORD ? DEMO_PASSWORD : null} />
          </section>
          <section aria-labelledby="regie-titre" className="lg:pt-2">
            <h2 id="regie-titre" className="mt-0">
              Depuis la régie
            </h2>
            <ul className="feature-list">
              <li>
                <Target aria-hidden="true" focusable="false" />
                <span>
                  <strong>Enregistrer un score</strong> : seule l&apos;amélioration du meilleur score rapporte des points.
                </span>
              </li>
              <li>
                <Gauge aria-hidden="true" focusable="false" />
                <span>
                  <strong>Suivre la progression</strong> de chaque équipe sur chaque défi.
                </span>
              </li>
              <li>
                <Sparkles aria-hidden="true" focusable="false" />
                <span>
                  <strong>Attribuer un bonus ou une pénalité</strong>, avec une raison affichée dans le fil d&apos;activité.
                </span>
              </li>
              <li>
                <Users aria-hidden="true" focusable="false" />
                <span>
                  <strong>Gérer les équipes</strong> : ajout, couleur, statut, suppression si elles n&apos;ont pas de points.
                </span>
              </li>
            </ul>
            <p className="text-sm text-muted">Chaque opération est inscrite au journal des points, avec votre nom. Elle ne s&apos;efface pas : une erreur se corrige par une nouvelle opération.</p>
          </section>
        </div>
      </>
    );
  }

  const competition = await getCurrentCompetition();
  const data = competition ? await reader.getCompetitionData(competition.id) : null;
  const deleted = (await searchParams).supprimee;

  const activeTeams: Option[] = (data?.teams ?? [])
    .filter((t) => t.status === "active")
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .map((t) => ({ value: t.id, label: t.name }));
  const challenges = challengeOptions(data?.challenges ?? []);
  const sortedTeams = [...(data?.teams ?? [])].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const totals = new Map((data?.leaderboard ?? []).map((r) => [r.teamId, r]));

  return (
    <>
      <PageStage
        title="Gestion des équipes"
        intro={data ? data.competition.name : undefined}
        aside={
          <div className="flex flex-wrap items-center gap-3">
            <p className="m-0">
              Connecté en tant que <strong>{session.name}</strong>
            </p>
            <LogoutButton action={logoutAction} />
          </div>
        }
      />
      <div className="container mt-8">

      {!canWrite && (
        <p className="notice notice--error">
          Lecture seule : la variable <code>SUPABASE_SERVICE_ROLE_KEY</code> n&apos;est pas configurée sur le serveur.
        </p>
      )}
      {deleted && <DeletedNotice key={deleted} name={deleted} />}
      {data?.competition.isFrozen && (
        <p className="notice">
          <strong>Compétition gelée :</strong> aucun point ne peut plus être ajouté.
        </p>
      )}

      {!data ? (
        <p>Aucune compétition en cours : créez-en une dans Supabase.</p>
      ) : (
        <>
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <section aria-labelledby="score-titre" className="panel">
              <h2 id="score-titre" className="panel__title">
                <Target aria-hidden="true" focusable="false" />
                Enregistrer un score
              </h2>
              <ScoreForm teams={activeTeams} challenges={challenges} initialKey={crypto.randomUUID()} />
            </section>
            <section aria-labelledby="progression-titre" className="panel">
              <h2 id="progression-titre" className="panel__title">
                <Gauge aria-hidden="true" focusable="false" />
                Mettre à jour une progression
              </h2>
              <ProgressForm teams={activeTeams} challenges={challenges} initialKey={crypto.randomUUID()} />
            </section>
            <section aria-labelledby="ajustement-titre" className="panel">
              <h2 id="ajustement-titre" className="panel__title">
                <Sparkles aria-hidden="true" focusable="false" />
                Bonus ou pénalité
              </h2>
              <AdjustmentForm teams={activeTeams} initialKey={crypto.randomUUID()} />
            </section>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <section aria-labelledby="equipes-titre" className="min-w-0">
              <h2 id="equipes-titre" className="mt-0">
                Équipes
              </h2>
              {/* Téléphone : liste compacte (même contenu que le tableau, qui est masqué). */}
              <ul className="team-list sm:hidden">
                {sortedTeams.map((t) => (
                  <li key={t.id}>
                    <TeamAvatar name={t.name} color={t.color} />
                    <span className="min-w-0">
                      <span className="block font-bold">{t.name}</span>
                      <span className="text-sm text-muted">
                        {TEAM_STATUS_LABEL[t.status]}, {formatNumber(totals.get(t.id)?.totalPoints ?? 0)} points
                      </span>
                    </span>
                    <Link href={`/admin/equipes/${t.id}`} className="row-action">
                      <Pencil aria-hidden="true" focusable="false" />
                      Modifier<span className="sr-only"> l&apos;équipe {t.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="table-scroll hidden sm:block" role="region" aria-labelledby="equipes-caption" tabIndex={0}>
                <table className="data-table">
                  <caption id="equipes-caption">
                    {data.teams.length} équipe{data.teams.length > 1 ? "s" : ""} inscrite{data.teams.length > 1 ? "s" : ""}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Équipe</th>
                      <th scope="col">Statut</th>
                      <th scope="col" className="num">
                        Points
                      </th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedTeams.map((t) => (
                        <tr key={t.id}>
                          <th scope="row">
                            <span className="team-cell">
                              <TeamAvatar name={t.name} color={t.color} />
                              <span className="font-bold">{t.name}</span>
                            </span>
                          </th>
                          <td>
                            <span className="tag">{TEAM_STATUS_LABEL[t.status]}</span>
                          </td>
                          <td className="num">{formatNumber(totals.get(t.id)?.totalPoints ?? 0)}</td>
                          <td>
                            <Link href={`/admin/equipes/${t.id}`} className="row-action">
                              <Pencil aria-hidden="true" focusable="false" />
                              Modifier<span className="sr-only"> l&apos;équipe {t.name}</span>
                            </Link>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-labelledby="ajout-titre" className="panel self-start">
              <h2 id="ajout-titre" className="panel__title">
                <UserPlus aria-hidden="true" focusable="false" />
                Ajouter une équipe
              </h2>
              <TeamForm mode="create" competitionId={data.competition.id} />
            </section>
          </div>
        </>
      )}
      </div>
    </>
  );
}
