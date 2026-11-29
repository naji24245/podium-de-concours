# Podium de concours — Nuit de l'Info

[![Base de données](https://github.com/naji24245/podium-de-concours/actions/workflows/db-check.yml/badge.svg?branch=main)](https://github.com/naji24245/podium-de-concours/actions/workflows/db-check.yml)

Sous-application de gamification : équipes, membres, défis, progression, badges et
classement mis à jour en temps réel, dans le respect de WCAG 2.2 AA.

Stack : PostgreSQL 16 (Supabase) · supabase-js · Next.js (App Router) · TypeScript.

## Application

```bash
npm run dev      # http://localhost:3000 (nécessite .env.local)
npm run build && npm start
```

| Route | Contenu |
|---|---|
| `/` | Liste des compétitions. |
| `/classement/<slug>` | Classement en temps réel (ex. `/classement/nuit-info-podium` avec le seed). |

La page de classement est rendue côté serveur avec les données à jour, puis le composant
client `LiveLeaderboard` prend le relais avec `useRealtimeLeaderboard`. Si le temps réel est
indisponible, le statut passe à « Hors direct · actualisation automatique » et un
rafraîchissement de secours a lieu toutes les 15 s.

Accessibilité (WCAG 2.2 AA) :
- `lang="fr"` et lien d'évitement.
- Vrai `<table>` avec `caption`, des en-têtes de colonne et des en-têtes de ligne (le nom de l'équipe).
- Changements de rang annoncés via `aria-live="polite"`.
- Statut exprimé par du texte, pas seulement par la couleur.
- Focus visible, contrastes vérifiés en mode clair et en mode sombre.
- Mise en page compacte jusqu'à 320 px et `prefers-reduced-motion` respecté.
- Avatars avec le texte alternatif de la base, remplacés par des initiales décoratives si l'image est indisponible.

## Base de données

### Installation

Prérequis : Node ≥ 22.9, Docker (pour les vérifications locales) et, pour déployer, le
[CLI Supabase](https://supabase.com/docs/guides/cli).

```bash
npm install
cp .env.example .env.local        # puis renseigner les clés Supabase
npm run db:check                  # base jetable : migrations + seed + 33 vérifications
```

Déploiement sur un projet Supabase :

```bash
supabase init                     # une seule fois (crée supabase/config.toml, ne touche pas aux migrations)
supabase link --project-ref <ref>
supabase db push                  # applique supabase/migrations/*.sql
# en local avec la pile Supabase complète : supabase start && supabase db reset (migrations + seed.sql)
```

### Commandes

| Commande | Rôle |
|---|---|
| `npm run db:check` | Démarre un `postgres:16-alpine` jetable (mot de passe aléatoire, port choisi par Docker, lié à 127.0.0.1), applique `supabase/local/bootstrap.sql` (rôles `anon`/`authenticated`/`service_role` et publication `supabase_realtime`, comme Supabase), les migrations, puis **deux fois** le seed, et vérifie tous les invariants. Code de sortie ≠ 0 en cas d'échec. `KEEP_DB=1` conserve le conteneur. |
| `npm run db:types` | Régénère `src/types/database.ts` par introspection du schéma migré (même structure que `supabase gen types typescript`). |
| `npm run typecheck` | Vérification TypeScript stricte. |

Ce que vérifie `db:check` : seed rejouable ; zéro écart cache ↔ historique, plus la détection
et la reconstruction d'un cache volontairement corrompu ; `UPDATE`, `DELETE` et `TRUNCATE` sur
l'historique refusés (même pour un superutilisateur) ; une clé d'idempotence rejouée rapporte
0 point ; 20 écritures concurrentes donnent le total exact, et 10 envois simultanés d'une même
clé ne sont appliqués qu'une fois ; refus des scores hors bornes, des pénalités positives, des
justifications absentes, des équipes inactives, des défis fermés ou d'une autre compétition et
des compétitions gelées ; RLS, masquage des emails, absence de droits d'écriture pour `anon` ;
index sur toutes les clés étrangères ; utilisation de l'index de tri par le classement.

### Modèle

```mermaid
erDiagram
  competitions ||--o{ teams : "inscrit"
  competitions ||--o{ challenges : "propose"
  competitions ||--o{ badges : "définit"
  competitions ||--o{ idempotency_keys : "dédoublonne"
  teams ||--o{ members : "compose"
  teams ||--|| team_scores : "cache 1-1 (temps réel)"
  teams ||--o{ team_challenge_progress : "avance"
  challenges ||--o{ team_challenge_progress : "suivi par"
  teams ||--o{ team_badges : "obtient"
  badges ||--o{ team_badges : "attribué"
  teams ||--o{ score_events : "historique"
  challenges |o--o{ score_events : "origine défi"
  badges |o--o{ score_events : "origine badge"
  score_events |o--o| score_events : "annule (événement inverse)"
  score_events |o--o| team_badges : "attribution / retrait"

  competitions {
    uuid id PK
    text name
    text slug UK
    timestamptz starts_at
    timestamptz ends_at "CHECK > starts_at"
    bool is_frozen
    timestamptz frozen_at
  }
  teams {
    uuid id PK
    uuid competition_id FK
    text name "UK (competition, lower(name))"
    text slug "UK (competition, slug)"
    text avatar_url
    text avatar_alt "NOT NULL (WCAG 1.1.1)"
    text color "#RRGGBB"
    team_status status "active | inactive | disqualified"
  }
  members {
    uuid id PK
    uuid team_id FK
    text display_name
    text email "nullable, UK (team, lower(email)), jamais public"
    bool is_captain "1 seul par équipe"
  }
  challenges {
    uuid id PK
    uuid competition_id FK
    smallint position "UK (competition, position)"
    text title
    int max_points "CHECK > 0"
    timestamptz opens_at
    timestamptz closes_at
  }
  team_challenge_progress {
    uuid team_id PK, FK
    uuid challenge_id PK, FK
    uuid competition_id FK
    progress_status status
    smallint percent "0..100"
    int best_score "0..max_points"
    int attempts
    timestamptz completed_at
    text updated_by
  }
  badges {
    uuid id PK
    uuid competition_id FK
    text code UK
    text name
    text icon_alt "NOT NULL"
    int bonus_points ">= 0"
  }
  team_badges {
    uuid id PK
    uuid team_id FK
    uuid badge_id FK
    bigint award_event_id FK
    bigint revoke_event_id FK
    timestamptz revoked_at
    text revoke_reason
  }
  score_events {
    bigint id PK "append-only"
    uuid team_id FK
    score_kind kind "challenge | badge | bonus | penalty | correction"
    int points "signe imposé par kind"
    uuid challenge_id FK
    uuid badge_id FK
    bigint reverses_event_id FK "UK"
    text reason
    text actor
    text idempotency_key FK
    timestamptz created_at
  }
  team_scores {
    uuid team_id PK, FK
    uuid competition_id FK
    int total_points
    int completed_challenges
    timestamptz last_points_at
  }
  idempotency_keys {
    text key PK
    uuid competition_id FK
    text operation
    text request_hash
    jsonb response
  }
```

### Choix d'architecture

- **Le journal est la vérité.** `score_events` est append-only : des triggers refusent `UPDATE`,
  `DELETE` et `TRUNCATE`, et les privilèges sont retirés. Une erreur se corrige par un événement
  `correction`, qui peut pointer l'événement annulé via `reverses_event_id` (unique, donc une
  seule annulation).
- **Un cache unique et léger pour le temps réel.** `team_scores` (1 ligne par équipe) est
  maintenu par trigger avec `total = total + delta`. C'est la seule table publiée dans
  `supabase_realtime` : une note produit une seule notification, et aucun rang n'est stocké.
  La vue `leaderboard` calcule `RANK()` avec le départage suivant : total ↓, défis terminés ↓,
  puis l'équipe arrivée la première à son total. Les équipes non actives ne sont pas classées.
  Les vues `score_cache_drift` et `challenge_score_drift` doivent rester vides ;
  `rebuild_team_scores()` répare le cache.
- **Concurrence.** Les fonctions verrouillent toujours dans le même ordre : compétition
  (`FOR SHARE`, ce qui fait attendre un gel concurrent), équipe, `team_scores` (`FOR UPDATE`,
  ce qui sérialise les écritures d'une même équipe), puis la progression. Aucun
  lire-calculer-écrire côté client.
- **Idempotence.** Chaque écriture prend une clé insérée en premier dans `idempotency_keys`.
  Un rejeu renvoie la réponse d'origine avec `points_awarded = 0`. La même clé avec d'autres
  paramètres donne l'erreur `PD005`. Côté application, la clé est générée **une fois par
  intention** (à l'ouverture du formulaire) et renvoyée telle quelle en cas de double clic ou
  de nouvelle tentative.
- **Seule l'amélioration rapporte.** `submit_challenge_score` crédite
  `max(0, score − meilleur score)` et compte toujours la tentative.
- **Intégrité.** Des CHECK portent sur les bornes, les signes et les justifications. Des clés
  étrangères composites `(…, competition_id)` garantissent que l'équipe, le défi et le badge
  appartiennent à la même compétition : c'est la seule duplication de `competition_id`, et elle
  est contrôlée par la base. Les points sont refusés si la compétition est gelée, l'équipe non
  active ou le défi fermé (sauf les corrections, autorisées sur une équipe inactive).
- **Sécurité.** La RLS est activée partout, en lecture publique seule. `members.email` et
  `score_events.idempotency_key` sont masqués par des privilèges par colonne (vue
  `members_public`). Aucune politique d'écriture : seul `service_role` écrit, et uniquement via
  les fonctions, dont `EXECUTE` est retiré à `anon` et `authenticated`.
- **Erreurs métier.** `PD001` journal append-only · `PD002` compétition gelée · `PD003` équipe
  non active · `PD004` défi fermé · `PD005` conflit d'idempotence · `PD006` donnée invalide ·
  `PD007` introuvable. Elles sont traduites en `PodiumError` typées dans `src/lib/db/errors.ts`.

### Couche d'accès (`src/lib/db/`)

| Fichier | Contenu |
|---|---|
| `client.ts` | Client public (clé anon) : lectures et temps réel. |
| `server.ts` | Client `service_role`, protégé par `server-only`. |
| `queries.ts` | `getLeaderboard`, `getProgressMatrix`, `getActivityFeed`. |
| `mutations.ts` | `submitChallengeScore`, `updateProgress`, `addBonus`, `addPenalty`, `addCorrection`, `reverseScoreEvent`, `correctChallengeScore`, `awardBadge`, `revokeBadge`, `setCompetitionFrozen`, `rebuildTeamScores` : serveur uniquement, `idempotencyKey` obligatoire. |
| `useRealtimeLeaderboard.ts` | `useRealtimeLeaderboard(competitionId)` : une souscription sur `team_scores`, relecture du classement avec anti-rebond, resynchronisation à la reconnexion, et `announcement` à placer dans `aria-live="polite"` (WCAG 4.1.3). |

```tsx
// Composant client
const { rows, status, announcement } = useRealtimeLeaderboard(competitionId, { initialRows });
return (
  <>
    <div aria-live="polite" className="sr-only">{announcement}</div>
    <table>…</table>
  </>
);
```
