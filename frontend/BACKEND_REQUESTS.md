# Demandes au backend

**Tout est appliqué** (30/11/2026). Aucune demande en attente.

| N° | Demande | Appliquée par |
|---|---|---|
| 1 | Fonction `delete_team` atomique | migration `20261130120000_frontend_requests.sql` ; `supabaseWriter.deleteTeam` l'appelle |
| 2 | Avatar facultatif sur `teams` | même migration ; le frontend n'envoie plus de faux `avatar_url` |
| 3 | Classement à une date passée, `leaderboard_at` | même migration ; les flèches ▲▼ l'utilisent via `loadLive()` |
| 4 | Workflow CI à la racine du dépôt | `.github/workflows/db-check.yml`, `working-directory: backend` |

Vérifications faites sans demande nouvelle :
- `team_scores` est bien dans la publication `supabase_realtime` ;
- `anon` lit toutes les tables et vues lues par le frontend (mêmes lignes que l'administrateur), sans accès aux emails.

Nouveau besoin côté base : ajouter une migration (jamais modifier une existante), ou le noter ici avec le SQL proposé et un contournement.
