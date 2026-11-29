# Décisions de conception — frontend

Chaque décision est suivie de sa justification. Ce fichier est complété à chaque étape.

## Architecture

| # | Décision | Justification |
|---|---|---|
| A1 | `frontend/` est la seule app Next.js livrée (App Router, TypeScript strict, Tailwind v4). `backend/` n'est jamais modifié. | Choix de l'équipe (question 1). Une seule app : pas d'API à maintenir, et la clé `service_role` reste sur le serveur. |
| A2 | La couche de données est abstraite (`PodiumReader` / `PodiumWriter`), avec deux implémentations : Supabase et démo en mémoire. | L'app tourne sans clés (jury, CI, Vercel en aperçu), et les pages ne savent pas d'où viennent les données. |
| A3 | Le mode démo reproduit les règles de la base : journal append-only, seul le meilleur score compte, idempotence, refus si gel / équipe inactive / défi fermé. | La démo se comporte comme la production : un jury qui teste `/admin` voit les mêmes refus. |
| A4 | Les données de démo reprennent `seed.sql` (mêmes équipes, défis, badges et opérations), datées sur les 4 dernières heures, plus 4 opérations récentes. | « Données réalistes inspirées du seed ». Les opérations récentes font bouger le classement dans l'heure, ce qui donne des flèches ▲▼ et une « Remontada » visibles. |
| A5 | Une simulation de jurys joue un score toutes les 20 à 45 s, déclenchée à la lecture (pas de minuterie). `DEMO_SIMULATION=0` la coupe. | Le temps réel se voit en démo. Rien ne tourne quand personne ne regarde. |
| A6 | Le classement est calculé côté serveur sous forme d'un instantané (`LiveSnapshot`), servi par `/api/live/[competitionId]`. En mode Supabase, le navigateur écoute `team_scores` (Realtime) et relit l'instantané. En démo, il interroge toutes les 5 s. | Un seul chemin de code pour les deux modes. La logique (variations, exploits) n'est écrite qu'une fois. |
| A7 | Le rang affiché est **toujours** celui de la vue `leaderboard` (points, puis défis terminés, puis ancienneté du score). La notion d'« ex æquo » est supprimée. | Décision de l'équipe (question 2, option B). |
| A8 | Les écritures passent par des Server Actions avec `SUPABASE_SERVICE_ROLE_KEY`, protégées par `ADMIN_PASSWORD` (cookie httpOnly signé). | La RLS n'accorde aucun droit d'écriture à `anon` (aucune politique d'écriture, `EXECUTE` retiré). |

## Identité visuelle

Le sujet : une nuit entière de code, un classement qu'on projette dans la salle et qu'on consulte sur son téléphone.

Concept : **le tableau des départs de nuit**. Le podium et les scores sont affichés sur un panneau bleu nuit à palettes, comme dans une gare, et chaque chiffre qui change bascule comme une palette. Le temps réel devient visible et concret, sans effet gratuit.

| Rôle | Clair | Sombre |
|---|---|---|
| Fond | `#EEF2F8` | `#0C1630` |
| Surface | `#FFFFFF` | `#13213F` |
| Encre | `#13203D` | `#EDF1FA` |
| Panneau (toujours sombre) | `#101C38` | `#081128` |
| Ambre des palettes | `#FFC547` | `#FFC547` |
| Or / argent / bronze | `#E8B23A` / `#C3CCDA` / `#D48B57` | identiques |

- **Typographie.**
  - Atkinson Hyperlegible Next pour le texte. Elle a été dessinée par le Braille Institute pour distinguer les caractères ambigus (I/l/1, O/0).
  - Barlow Condensed pour les titres et les chiffres. Ses chiffres étroits et tabulaires sont ceux d'un panneau d'affichage.
  - Corps de 17 px, échelle d'environ 1,25.
- **Principe de retenue.** Le seul élément spectaculaire est le panneau du podium. Le reste (tableau, fil, formulaires) est sobre, aligné à gauche, sans cartes décoratives.
- **Mouvement.**
  - Au chargement, un seul moment orchestré : les marches montent dans l'ordre 2, 1, 3.
  - Les palettes basculent quand un chiffre change.
  - Confettis quand une équipe entre dans le top 3.
  - Tout est désactivé avec `prefers-reduced-motion`.
- **Contraste vérifié automatiquement** (`npm run check:contrast`) : ≥ 4.5:1 pour le texte et ≥ 3:1 pour les composants, dans les deux thèmes.
