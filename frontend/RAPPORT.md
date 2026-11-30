# Rapport de livraison — frontend du Podium de concours

Branche `frontend`, non poussée. Application dans `frontend/`. `backend/` n'a reçu qu'une **nouvelle migration** (`20261130120000_frontend_requests.sql`) et ses types générés ; aucune migration existante n'a été modifiée. Le workflow CI a été déplacé à la racine (`.github/workflows/db-check.yml`).

**Mis à jour le 30/11/2026** : mode Supabase validé de bout en bout sur une pile locale, demandes backend appliquées, rangs sans saut, police sans avertissement.

## Ce qui est fait, page par page

### Fondations
- Application Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4.
- Couche de données abstraite `reader` / `writer` avec deux sources :
  - **Supabase** : lecture avec la clé anon, Realtime sur `team_scores`, écritures via les fonctions métier avec `service_role`, côté serveur uniquement ;
  - **démo** : magasin en mémoire qui reproduit les règles de la base, scénario repris de `seed.sql`, simulation de jurys. Bandeau « Mode démo ».
- Identité visuelle « Le Direct » (refonte du 30/11) : habillage de retransmission e-sport, scène sous projecteurs, podium en métal, tour de chronométrage, coupe en biais. Captures dans `design-previews/`.
- Thème clair et sombre (suit le système, bouton `aria-pressed`, pas de flash au chargement).
- Contrastes vérifiés par un script : 96 paires conformes.

### `/` — Classement en direct
- Podium du top 3 : les marches montent dans l'ordre 2, 1, 3, couronne sur le leader ; une équipe qui change de marche s'y déplace. L'ordre du DOM suit le rang, le placement est fait en CSS.
- Tableau complet :
  - rang de la base, avec une pastille de médaille pour le top 3 ;
  - équipe, avec un lien vers sa fiche ;
  - points qui montent jusqu'à leur nouvelle valeur ; les lignes glissent quand le rang change ;
  - évolution sur 1 h (▲ +2 / ▼ −1 / = Stable / Nouvelle, avec une phrase pour les lecteurs d'écran) ;
  - défis terminés ;
  - barre d'avancement avec le pourcentage écrit ;
  - exploits.
- Règle de départage sous le tableau, reliée par `aria-describedby`.
- Fil d'activité : les 15 derniers points, sur deux colonnes en grand écran.
- Section « En attente de premiers points » : équipes non actives ou sans aucun point.
- Temps réel : Realtime Supabase avec anti-rebond, resynchronisation et relecture de secours toutes les 15 s. En démo, relecture toutes les 5 s.
- Statut de connexion écrit (`role="status"`).
- Région `aria-live="polite"` : nouveau leader, entrée dans le top 3, exploit débloqué. Les annonces sont regroupées, au plus une toutes les 5 s, et une case permet de les couper.
- Bouton « Mettre le direct en pause » (WCAG 2.2.2).

### `/equipes/[id]` — Détail d'une équipe
- Chiffres clés sur le panneau : rang, points, défis terminés, évolution.
- Tableau de progression par défi : statut écrit, défis à venir avec leur date d'ouverture, meilleur score sur le maximum, tentatives.
- Les 4 exploits, débloqués ou à débloquer, avec leur règle.
- Badges officiels actifs et badges retirés, avec la raison du retrait.
- Membres, avec le capitaine signalé.
- Historique complet des points.
- Rafraîchissement en direct sans rechargement, fil d'Ariane, page 404 dédiée.

### `/admin` — Gestion des équipes
- Connexion par `ADMIN_PASSWORD` : cookie httpOnly signé HMAC, `SameSite=Strict`, limité à `/admin`, valable 8 h. Attente imposée après 5 échecs.
- Le nom saisi à la connexion est enregistré comme auteur (`actor`) dans le journal.
- Formulaires :
  - enregistrer un score : seule l'amélioration rapporte, et le message dit combien de points ont été gagnés ;
  - mettre à jour une progression ;
  - bonus ou pénalité avec justification ;
  - créer et modifier une équipe : nom, couleur, statut ;
  - supprimer une équipe, uniquement sans historique, après confirmation dans un `<dialog>` natif. Sinon l'interface propose « Inactive ».
- Server Actions : la clé `service_role` n'est jamais exposée. Vérifié : aucune trace dans `.next/static`.
- Clé d'idempotence par formulaire, renouvelée après chaque succès.
- Accessibilité des formulaires :
  - labels visibles, aides et erreurs reliées par `aria-describedby`, `aria-invalid` ;
  - récapitulatif d'erreurs avec liens vers les champs, focus sur la première erreur ;
  - succès focalisé.

### `/accessibilite` — Déclaration d'accessibilité
- Contenu :
  - niveau visé (WCAG 2.2 AA / RGAA 4.1) et état « partiellement conforme », assumé faute d'audit externe ;
  - mesures prises par thème ;
  - limites connues ;
  - méthode de test ;
  - contact et recours (Défenseur des droits).

### Gamification
- Exploits calculés, distincts des badges officiels et sans points : **Coup d'envoi**, **Série de 3**, **Remontada** (+3 places), **Complétiste**. Les règles exactes sont dans `DESIGN.md`.
- Célébration à l'entrée dans le top 3 ou à la prise de tête : bandeau de 4 s et confettis de 1,8 s, sans clignotement, désactivés en mouvement réduit.

## Décisions prises (résumé de DESIGN.md)

- **Architecture.**
  - `frontend/` est la seule app. `backend/` : nouvelles migrations uniquement, jamais de modification d'une migration existante.
  - Deux sources de données, dont un mode démo fidèle à la base.
  - Le classement est un instantané calculé côté serveur, servi par `/api/live/[id]` et relu sur notification Realtime.
- **Rang.**
  - C'est toujours celui de la vue `leaderboard`, sans « ex æquo » (option B).
  - Les équipes sans points ou non actives sont mises à part. Sinon, au démarrage, `RANK()` mettrait tout le monde 1er.
- **Évolution ▲▼.** Comparaison avec le classement d'il y a 1 h, fourni par la fonction SQL `leaderboard_at` (même tri que la vue). Elle ne se remet pas à zéro au rechargement.
- **Numérotation.** L'ordre est celui de la vue, renuméroté avec `RANK()` parmi les équipes affichées : plus de saut (1 à 6 puis 9) quand une équipe passe sous zéro.
- **Annonces.**
  - Seuls les changements importants sont annoncés, regroupés et désactivables.
  - L'heure de mise à jour n'est pas dans la région de statut, pour ne pas l'annoncer à chaque relecture.
  - Pause du direct.
- **Gamification.** Les exploits ne rapportent pas de points. « Premier sang » est renommé « Coup d'envoi » pour ne pas le confondre avec le badge officiel du même nom.
- **Gestion.**
  - Mot de passe unique et cookie signé.
  - Suppression réservée aux équipes sans historique, puisque le journal est append-only.
  - Validation côté serveur, avec gestion du focus.
- **Design.**
  - Le podium est le seul élément spectaculaire ; micro-animations (Motion) coupées par `prefers-reduced-motion`.
  - Anybody (largeur variable, italique) pour les titres et les chiffres, Lexend pour le texte.
  - Le fil passe sous le tableau pour lui laisser toute la largeur.

## Résultats

| Vérification | Résultat |
|---|---|
| `npm run lint` | ✅ 0 erreur, 0 avertissement |
| `npm run typecheck` (`tsc --noEmit`, strict + `noUncheckedIndexedAccess`) | ✅ 0 erreur |
| `npm run build` | ✅ réussi, **0 avertissement** (Anybody et Lexend : polices de secours ajustées) |
| `npm run check:contrast` | ✅ 96/96 paires conformes (48 en clair, 48 en sombre) |
| `npm run test:e2e` (Playwright 1.65 + axe-core 4.14, Chromium) | ✅ **35/35 tests passent** : 31 en mode démo + 4 en mode Supabase, aucun ignoré |
| `backend/` `npm run db:check` (Postgres 16 jetable) | ✅ 33/33 vérifications, les 2 migrations appliquées |
| `backend/` `npm run db:types` | ✅ identique aux types commités (aucune différence) |
| Clé `service_role` dans les fichiers servis au navigateur | ✅ absente (`.next/static`, `.next-supabase/static`) |

Détail des 31 tests Playwright du projet « demo » :
- 18 tests axe, **0 violation** sur `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` et `wcag22aa`. Ils couvrent 9 états de page (classement, fiche équipe, connexion, déclaration, 404, gestion connectée, formulaire en erreur, modification d'équipe…) × 2 thèmes.
- 1 test de structure : `lang`, titre, un seul `h1`, zones de page.
- 7 tests clavier :
  - lien d'évitement et focus visible ;
  - pause du direct ;
  - bascule de thème ;
  - classement vers fiche équipe ;
  - focus sur la première erreur ;
  - succès focalisé ;
  - dialogue fermé par Échap qui rend le focus, puis focus sur la confirmation de suppression.
- 5 tests d'affichage : 4 pages à 320 px sans défilement horizontal, zoom 200 %, mouvement réduit, cibles ≥ 24 px.

Les 4 tests du projet « supabase » (`tests/e2e/supabase.spec.ts`, ignorés sans variables) :
- classement branché sur la base, statut « En direct », pas de bandeau démo, 0 violation axe ;
- temps réel sur deux onglets : score puis bonus saisis dans `/admin`, mise à jour de l'autre onglet sans rechargement, annonce `aria-live` « Nouveau leader : … » ;
- création, modification, passage en inactive puis suppression (`delete_team`), focus sur la confirmation ;
- refus de supprimer une équipe avec historique.

### Mode Supabase local

- `npm run supabase:local` (`scripts/supabase-local.sh`) : `supabase start` puis `db reset`. Les 2 migrations et le seed s'appliquent sans erreur. Les clés locales et `ADMIN_PASSWORD` sont écrits dans `frontend/.env.local` (ignoré par git). Le script travaille dans `frontend/.supabase-local/`, avec des liens vers `backend/supabase/`, sans rien écrire dans `backend/`.
- **Realtime** : `team_scores` est la seule table de la publication `supabase_realtime`.
- **RLS** : `anon` lit les 10 sources lues par le frontend (`competitions`, `teams`, `members_public`, `challenges`, `badges`, `leaderboard`, `team_challenge_progress`, `score_events`, `team_badges`, `team_scores`) avec autant de lignes que l'administrateur, et n'accède pas aux emails. Aucune demande backend nécessaire.
- **Nouvelle migration**, testée aussi dans PGlite avant le démarrage de Docker :
  - `leaderboard_at(maintenant)` donne exactement les rangs de la vue (8 équipes) ;
  - un avatar sans texte alternatif est refusé (23514) ;
  - `delete_team` est refusée à `anon` (42501), refuse une équipe avec historique (PD006) ou inconnue (PD007), et supprime une équipe vide.

### Tests agent-browser (Chrome 158)

Mode Supabase, deux onglets (classement et `/admin`), le 30/11 :

| Étape | Résultat |
|---|---|
| Connexion admin | ✅ |
| Création de « Les Hiboux » | ✅ message « Équipe « Les Hiboux » ajoutée. » |
| Score de 90 sur le défi 1 | ✅ succès focalisé (« +90 points ») ; l'autre onglet affiche l'équipe 6e à 90 points sans rechargement |
| Bonus de 600 points | ✅ l'autre onglet passe Les Hiboux en tête du podium ; `aria-live="polite"` annonce « Nouveau leader : Les Hiboux, 690 points. L'équipe Les Hiboux débloque l'exploit « Remontada ». » |
| Suppression d'une équipe avec historique | ✅ impossible, l'interface explique pourquoi et propose « Inactive » |
| Renommage en « Les Grands Hiboux » + inactive | ✅ l'autre onglet la range dans « En attente de premiers points », rangs 1 à 7 sans saut, annonce du nouveau leader |
| Création puis suppression de « Les Chouettes » | ✅ dialogue : focus sur « Annuler », Échap rend le focus ; suppression via `delete_team`. **Bug trouvé** : le focus restait sur `<body>` après la redirection. Corrigé : focus sur « Équipe « Les Chouettes » supprimée. » |

Première passe, en mode démo :

| Page | Testé | Trouvé et corrigé |
|---|---|---|
| `/` | Bureau en clair (1 366 px), mobile en sombre (375 px), ordre de tabulation, simulation en direct, célébration déclenchée depuis un second onglet : annonce « Nouveau leader… », bandeau et exploit « Remontada » | Les styles maison, hors `@layer`, écrasaient les utilitaires Tailwind (bandeau démo tronqué). Marche de bronze coupée. Colonne Exploits coupée à 1 280 px, d'où le fil déplacé sous le tableau. Accord des annonces (« L'équipe X débloque… »). Menu décalé. |
| `/equipes/[id]` | Bureau en clair, mobile en sombre (390 px) | — |
| `/admin` | Connexion vide (focus sur « Votre nom », 2 erreurs liées), mauvais mot de passe, score hors bornes (erreur sur le champ), score valide (succès focalisé, +207 points), création d'équipe, dialogue de suppression (Échap rend le focus) puis suppression | — |
| `/accessibilite` | Mobile en sombre | Ni marges ni puces, à cause du reset de Tailwind : rythme typographique ajouté. |

Corrigé grâce à Playwright :
- À 320 px, les textes `.sr-only` du tableau débordaient de la zone défilable, d'où un défilement horizontal de la page (824 px).
- Cases à cocher et boutons radio portés de 20 à 24 px.

## Ce qui ne marche pas ou reste à faire

- **Supabase hébergé.** Validé sur une pile Supabase locale (CLI 3.4.0), pas encore sur un projet hébergé. Appliquer la nouvelle migration (`supabase db push`) avant de brancher le frontend.
- **Lecteurs d'écran.** Aucun test avec NVDA, JAWS ou VoiceOver, seulement l'arbre d'accessibilité et axe. La déclaration le dit.
- **Pas encore dans `/admin`** : attribution et retrait de badges, corrections de score de défi, gel de la compétition, gestion des membres. Les fonctions métier existent côté base.
- **Authentification.** Un mot de passe partagé, pas de comptes par jury. Le freinage des essais est en mémoire, propre à chaque instance.
- **Mode démo sur Vercel.** Les données vivent dans la mémoire de l'instance et repartent du seed à chaque démarrage à froid.
- **Données de test.** Les tests « mode Supabase » laissent des équipes « Test Direct … » inactives dans la base locale : le journal append-only interdit de les supprimer. `npm run supabase:local` repart d'une base propre.
- **Flèches ▲▼ sur le seed.** Les événements du seed backend datent de moins d'une heure : les flèches affichent « Pas encore d'historique » jusqu'à ce que la compétition ait une heure d'historique. C'est le comportement prévu.

## Contenu de BACKEND_REQUESTS.md

**Tout est appliqué** (30/11/2026). Aucune demande en attente.

| N° | Demande | Appliquée par |
|---|---|---|
| 1 | Fonction `delete_team` atomique | migration `20261130120000_frontend_requests.sql` ; `supabaseWriter.deleteTeam` l'appelle |
| 2 | Avatar facultatif sur `teams` | même migration ; le frontend n'envoie plus de faux `avatar_url` |
| 3 | Classement à une date passée, `leaderboard_at` | même migration ; les flèches ▲▼ l'utilisent via `loadLive()` (renvoie du `jsonb`, car le générateur de types du dépôt ne gère pas `RETURNS TABLE`) |
| 4 | Workflow CI à la racine du dépôt | `.github/workflows/db-check.yml`, `working-directory: backend`, déclenché par `backend/**` |

## Commits (`git log --oneline main..frontend`)

```
280b3fd chore(frontend): tsconfig tel que réécrit par next build (types de .next-supabase)
1f5d19e fix(frontend): focus sur la confirmation après suppression d'une équipe
2200a3b fix(frontend): ESLint ignore le build .next-supabase et la pile Supabase locale
b609317 fix(frontend): test mode Supabase, attendre la page de modification avant de saisir
54ceaa4 docs: demandes backend appliquées, règle des migrations et test du mode Supabase
290706a ci: workflow db-check déplacé à la racine du dépôt
426a96b refactor(frontend): delete_team, avatar facultatif et variations via leaderboard_at
9fada2e feat(backend): migration delete_team, avatar facultatif et leaderboard_at
ef50d6f test(frontend): projet Playwright « mode Supabase » et pile Supabase locale
eb9ccaa fix(frontend): rangs consécutifs et police sans avertissement
178b11d docs(frontend): rapport de livraison
99f8827 docs: section Frontend du README et règles finales du skill podium-frontend
6939e6c test(frontend): tests Playwright + axe et corrections d'accessibilité
19ee384 feat(frontend): exploits calculés et célébration du podium
2cf1aec feat(frontend): déclaration d'accessibilité et pause du direct
50e0962 feat(frontend): gestion des équipes protégée par mot de passe
1d2dab1 feat(frontend): page de détail d'une équipe
364ce8e feat(frontend): page de classement en direct
cbe0a86 feat(frontend): architecture, sources de données Supabase et démo
```

Plus le commit de ce rapport : `docs(frontend): rapport mis à jour, mode Supabase validé`.
