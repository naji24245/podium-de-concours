/**
 * Données de démonstration, reprises de backend/supabase/seed.sql (mêmes équipes, défis,
 * badges et opérations), puis datées sur les quatre dernières heures. Quelques opérations
 * récentes en plus font bouger le classement dans l'heure (flèches ▲▼, « Remontada »).
 */
import { DemoStore } from "./store";

export const DEMO_COMPETITION_ID = "11111111-1111-4111-8111-111111111111";
const C = DEMO_COMPETITION_ID;

const T = {
  t1: "a0000000-0000-4000-8000-000000000001",
  t2: "a0000000-0000-4000-8000-000000000002",
  t3: "a0000000-0000-4000-8000-000000000003",
  t4: "a0000000-0000-4000-8000-000000000004",
  t5: "a0000000-0000-4000-8000-000000000005",
  t6: "a0000000-0000-4000-8000-000000000006",
  t7: "a0000000-0000-4000-8000-000000000007",
  t8: "a0000000-0000-4000-8000-000000000008",
} as const;
const D = {
  d1: "c0000000-0000-4000-8000-000000000001",
  d2: "c0000000-0000-4000-8000-000000000002",
  d3: "c0000000-0000-4000-8000-000000000003",
  d4: "c0000000-0000-4000-8000-000000000004",
  d5: "c0000000-0000-4000-8000-000000000005",
} as const;
const B = {
  premier: "b0000000-0000-4000-8000-000000000001",
  perfect: "b0000000-0000-4000-8000-000000000002",
  eclair: "b0000000-0000-4000-8000-000000000003",
  inclusif: "b0000000-0000-4000-8000-000000000004",
  entraide: "b0000000-0000-4000-8000-000000000005",
  nocta: "b0000000-0000-4000-8000-000000000006",
} as const;

const DAY = 86_400_000;
const MIN = 60_000;

export function createDemoStore(now = Date.now()): DemoStore {
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);
  const day = today.getTime();
  const iso = (t: number) => new Date(t).toISOString();

  const teams = [
    [T.t1, "Les Noctambules", "les-noctambules", "#1F4E9E", "active"],
    [T.t2, "Bit Busters", "bit-busters", "#B3261E", "active"],
    [T.t3, "Café Crème", "cafe-creme", "#6B4226", "active"],
    [T.t4, "Null Pointers", "null-pointers", "#2E7D32", "active"],
    [T.t5, "Les Lucioles", "les-lucioles", "#7A5C00", "active"],
    [T.t6, "Pixel Pirates", "pixel-pirates", "#5B2A86", "active"],
    [T.t7, "Les Insomniaques", "les-insomniaques", "#00695C", "active"],
    [T.t8, "Équipe Fantôme", "equipe-fantome", "#545454", "inactive"],
  ] as const;

  const firstNames = ["Alex", "Camille", "Dominique", "Sacha", "Noa", "Charlie", "Eden", "Lou"];

  const store = new DemoStore({
    competition: {
      id: C,
      name: "Nuit de l'Info — Podium",
      slug: "nuit-info-podium",
      startsAt: iso(day - DAY),
      endsAt: iso(day + 60 * DAY),
      isFrozen: false,
    },
    teams: teams.map(([id, name, slug, color, status]) => ({ id, competitionId: C, name, slug, color, status })),
    members: teams.flatMap(([id, , slug], ti) =>
      [1, 2, 3, 4].map((n) => ({
        id: `${id}-m${n}`,
        teamId: id,
        displayName: `${firstNames[(ti + 1 + n) % 8]} ${slug[0]!.toUpperCase()}.${n}`,
        isCaptain: n === 1,
      })),
    ),
    challenges: [
      [D.d1, 1, "Accessibilité d'abord", "Atteindre WCAG 2.2 AA sur la page d'accueil.", 100, -1],
      [D.d2, 2, "Éco-conception", "Page de moins de 500 Ko.", 150, -1],
      [D.d3, 3, "Temps réel", "Classement mis à jour sans rechargement.", 200, -1],
      [D.d4, 4, "Sécurité", "Aucune faille OWASP Top 10.", 250, -1],
      [D.d5, 5, "Grand final", "Démonstration devant le jury.", 300, 2],
    ].map(([id, position, title, description, maxPoints, opensDay]) => ({
      id: id as string,
      position: position as number,
      title: title as string,
      description: description as string,
      maxPoints: maxPoints as number,
      opensAt: iso(day + (opensDay as number) * DAY),
      closesAt: iso(day + 30 * DAY),
    })),
    badges: [
      [B.premier, "premier-sang", "Premier sang", "Première équipe à terminer un défi.", "Icône : une goutte et le chiffre 1", 25],
      [B.perfect, "perfectionniste", "Perfectionniste", "Score maximal sur un défi.", "Icône : une cible touchée au centre", 50],
      [B.eclair, "eclair", "Éclair", "Défi terminé en moins d'une heure.", "Icône : un éclair jaune", 30],
      [B.inclusif, "inclusif", "Inclusif", "Audit d'accessibilité sans erreur.", "Icône : deux mains qui se serrent", 40],
      [B.entraide, "entraide", "Entraide", "A aidé une autre équipe.", "Icône : un cœur entre deux bulles", 20],
      [B.nocta, "noctambule", "Noctambule", "Présent à 4 h du matin (honorifique).", "Icône : une lune et des étoiles", 0],
    ].map(([id, code, name, description, iconAlt, bonusPoints]) => ({
      id: id as string,
      code: code as string,
      name: name as string,
      description: description as string,
      iconAlt: iconAlt as string,
      bonusPoints: bonusPoints as number,
    })),
    progress: [],
    events: [],
    teamBadges: [],
  });

  // Scénario du seed SQL, une opération toutes les 4 minutes à partir de « il y a 4 h ».
  const ops: Array<(s: DemoStore) => unknown> = [
    (s) => s.submitScore("seed:score:t1-d1", T.t1, D.d1, 100, "Jury A"),
    (s) => s.awardBadge("seed:badge:t1-premier", T.t1, B.premier, "Jury A"),
    (s) => s.submitScore("seed:score:t2-d1", T.t2, D.d1, 60, "Jury A"),
    (s) => s.submitScore("seed:score:t3-d1", T.t3, D.d1, 80, "Jury C"),
    (s) => s.submitScore("seed:score:t1-d2", T.t1, D.d2, 120, "Jury B"),
    (s) => s.submitScore("seed:score:t4-d1", T.t4, D.d1, 45, "Jury A"),
    (s) => s.updateProgress("seed:progress:t7-d1", T.t7, D.d1, "in_progress", 10, "Jury A"),
    (s) => s.submitScore("seed:score:t2-d2", T.t2, D.d2, 150, "Jury B"),
    (s) => s.awardBadge("seed:badge:t2-perfect", T.t2, B.perfect, "Jury B"),
    (s) => s.submitScore("seed:score:t6-d1", T.t6, D.d1, 70, "Jury A"),
    (s) => s.submitScore("seed:score:t1-d3", T.t1, D.d3, 150, "Jury A"),
    (s) => s.awardBadge("seed:badge:t1-perfect", T.t1, B.perfect, "Jury A"),
    (s) => s.submitScore("seed:score:t3-d4", T.t3, D.d4, 200, "Jury C"),
    (s) => s.awardBadge("seed:badge:t3-eclair", T.t3, B.eclair, "Jury C"),
    (s) => s.submitScore("seed:score:t4-d2", T.t4, D.d2, 90, "Jury B", 70),
    (s) => s.submitScore("seed:score:t5-d3", T.t5, D.d3, 180, "Jury C"),
    (s) => s.submitScore("seed:score:t7-d2", T.t7, D.d2, 30, "Jury B", 20),
    (s) => s.submitScore("seed:score:t2-d1-retry", T.t2, D.d1, 85, "Jury A"),
    (s) => s.submitScore("seed:score:t2-d1-retry2", T.t2, D.d1, 50, "Jury A"),
    (s) => s.submitScore("seed:score:t3-d1", T.t3, D.d1, 80, "Jury C"), // requête rejouée : 0 point
    (s) => s.updateProgress("seed:progress:t6-d2", T.t6, D.d2, "in_progress", 40, "Jury B"),
    (s) => s.awardBadge("seed:badge:t4-inclusif", T.t4, B.inclusif, "Jury A"),
    (s) => s.awardBadge("seed:badge:t5-entraide", T.t5, B.entraide, "Jury C"),
    (s) => s.awardBadge("seed:badge:t6-nocta", T.t6, B.nocta, "Jury B"),
    (s) => s.awardBadge("seed:badge:t3-inclusif", T.t3, B.inclusif, "Jury C"),
    (s) =>
      s.revokeBadge("seed:revoke:t3-inclusif", T.t3, B.inclusif, "Attribué par erreur : l'audit comportait 3 erreurs de contraste", "Jury C"),
    (s) => s.addAdjustment("seed:penalty:t5", T.t5, "penalty", -20, "Soumission après l'heure limite", "Jury C"),
    (s) => s.addAdjustment("seed:bonus:t4", T.t4, "bonus", 15, "Prix du public", "Jury B"),
    (s) => s.correctChallengeScore("seed:correct:t1-d3", T.t1, D.d3, 140, "Erreur de saisie du jury (140 et non 150)", "Jury A"),
    (s) => s.addAdjustment("seed:bonus:t6-dup", T.t6, "bonus", 10, "Bonus présentation", "Jury B"),
    (s) => {
      const dup = s.state.events.find((e) => e.kind === "bonus" && e.teamId === T.t6 && e.reason === "Bonus présentation");
      return s.addAdjustment("seed:reverse:t6-dup", T.t6, "correction", 0, "Bonus saisi en double", "Jury B", dup?.id ?? null);
    },
  ];
  // Opérations récentes (moins d'une heure) : les Lucioles remontent de la 5e à la 2e place.
  const recent: Array<[number, (s: DemoStore) => unknown]> = [
    [50, (s) => s.submitScore("demo:recent:t5-d1", T.t5, D.d1, 95, "Jury A")],
    [34, (s) => s.submitScore("demo:recent:t4-d3", T.t4, D.d3, 110, "Jury C")],
    [21, (s) => s.submitScore("demo:recent:t5-d2", T.t5, D.d2, 140, "Jury B")],
    [9, (s) => s.updateProgress("demo:recent:t7-d3", T.t7, D.d3, "in_progress", 35, "Jury C")],
  ];

  // DEMO_SCENARIO=debut : début de soirée, aucune opération jouée (états vides du classement).
  if (process.env.DEMO_SCENARIO === "debut") return store;

  const start = now - 4 * 60 * MIN;
  ops.forEach((op, i) => {
    store.now = () => start + i * 4 * MIN;
    op(store);
  });
  for (const [minutesAgo, op] of recent) {
    store.now = () => now - minutesAgo * MIN;
    op(store);
  }
  store.now = () => Date.now();
  return store;
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulation des jurys : appelée à chaque lecture, elle joue au plus quelques
 * opérations dont l'heure est passée (une toutes les 20 à 45 s). Pas de minuterie :
 * rien ne tourne quand personne ne regarde. Désactivable avec DEMO_SIMULATION=0.
 */
export class DemoSimulator {
  private random = mulberry32(2025);
  private next = Date.now() + 20_000;
  private seq = 0;

  constructor(private readonly store: DemoStore) {}

  tick(now = Date.now()): void {
    if (process.env.DEMO_SIMULATION === "0") return;
    let played = 0;
    while (this.next <= now && played < 3) {
      this.playOne();
      this.next += 20_000 + Math.floor(this.random() * 25_000);
      played++;
    }
    if (this.next <= now) this.next = now + 20_000; // serveur resté inactif : on ne rattrape pas tout
  }

  private playOne(): void {
    const { teams, challenges, progress } = this.store.state;
    const active = teams.filter((t) => t.status === "active");
    const open = challenges.filter((c) => Date.parse(c.opensAt) <= Date.now() && Date.now() <= Date.parse(c.closesAt));
    const candidates = active.flatMap((t) =>
      open
        .map((c) => ({ t, c, cell: progress.find((p) => p.teamId === t.id && p.challengeId === c.id) }))
        .filter(({ cell, c }) => (cell?.bestScore ?? 0) < c.maxPoints),
    );
    if (candidates.length === 0) return;
    const pick = candidates[Math.floor(this.random() * candidates.length)]!;
    const best = pick.cell?.bestScore ?? 0;
    const gain = Math.ceil(pick.c.maxPoints * (0.1 + this.random() * 0.3));
    const jury = ["Jury A", "Jury B", "Jury C"][Math.floor(this.random() * 3)]!;
    try {
      this.store.submitScore(`demo:sim:${++this.seq}:${Date.now()}`, pick.t.id, pick.c.id, Math.min(pick.c.maxPoints, best + gain), jury);
    } catch {
      // une opération refusée (défi fermé…) est simplement ignorée
    }
  }
}
