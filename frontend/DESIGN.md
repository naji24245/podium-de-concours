# Décisions de conception — frontend

Chaque décision est suivie de sa justification. Ce fichier est complété à chaque étape.

## Architecture

| # | Décision | Justification |
|---|---|---|
| A1 | `frontend/` est la seule app Next.js livrée (App Router, TypeScript strict, Tailwind v4). `backend/` ne reçoit que de nouvelles migrations, jamais de modification d'une migration existante (règle révisée le 30/11). | Choix de l'équipe (question 1). Une seule app : pas d'API à maintenir, et la clé `service_role` reste sur le serveur. |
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
  - Atkinson Hyperlegible pour le texte. Elle a été dessinée par le Braille Institute pour distinguer les caractères ambigus (I/l/1, O/0).
  - Version d'origine (400 et 700) plutôt que « Next » : Next.js n'a de métriques que pour l'originale, ce qui lui permet de générer une police de secours ajustée. Résultat : pas d'avertissement au build et pas de décalage de mise en page au chargement.
  - Barlow Condensed pour les titres et les chiffres. Ses chiffres étroits et tabulaires sont ceux d'un panneau d'affichage.
  - Corps de 17 px, échelle d'environ 1,25.
- **Principe de retenue.** Le seul élément spectaculaire est le panneau du podium. Le reste (tableau, fil, formulaires) est sobre, aligné à gauche, sans cartes décoratives.
  - Passe de design du 30/11 : les exploits, les badges officiels et les équipes en attente étaient des grilles de cartes identiques, contraires à ce principe. Ils deviennent des listes « registre » (`.ledger`) séparées par un filet, comme le fil d'activité. Un exploit débloqué a un disque plein cerclé d'ambre ; un exploit à débloquer, un cercle pointillé. L'état reste écrit (« Débloqué » / « À débloquer »).
  - Sur le panneau de la fiche équipe, l'évolution s'affiche dans la voix des autres chiffres (grands chiffres ambre) au lieu d'une pastille blanche, qui ressemblait à une case vide quand il n'y a pas encore d'historique ; ce cas est désormais écrit en toutes lettres.
- **Mouvement.**
  - Au chargement, un seul moment orchestré : les marches montent dans l'ordre 2, 1, 3.
  - Les palettes basculent quand un chiffre change.
  - Confettis quand une équipe entre dans le top 3.
  - Tout est désactivé avec `prefers-reduced-motion`.
- **Contraste vérifié automatiquement** (`npm run check:contrast`) : ≥ 4.5:1 pour le texte et ≥ 3:1 pour les composants, dans les deux thèmes.

## Pages et navigation

| # | Décision | Justification |
|---|---|---|
| P1 | La navigation principale a 3 entrées : Classement (`/`), Gestion des équipes (`/admin`), Accessibilité (`/accessibilite`). Les fiches `/equipes/[id]` sont rattachées à « Classement », avec un fil d'Ariane. | C'est le parcours du public : on regarde le classement, on clique une équipe. Le jury va dans la gestion. |
| P2 | `/` affiche la compétition `COMPETITION_SLUG`, sinon celle qui est en cours (la plus récente). | Une seule compétition par soirée : on arrive directement sur le classement, sans écran de sélection. |
| P3 | Les fiches d'équipe utilisent l'identifiant (UUID), pas le slug. | Le slug n'est unique que par compétition, l'UUID l'est partout. |
| P4 | Le fil d'activité passe **sous** le tableau, sur deux colonnes à partir de 768 px. | Avec 7 colonnes, le tableau a besoin de toute la largeur : à côté du fil, la colonne Exploits était coupée à 1 280 px. |

## Classement

| # | Décision | Justification |
|---|---|---|
| C1 | Une équipe est « En attente de premiers points » si elle n'est pas active **ou** si elle n'a encore aucun événement de points. Les autres sont au tableau, avec le rang de la base. | Au démarrage, toutes les équipes sont à 0 et `RANK()` les mettrait toutes 1res. En les écartant, le tableau ne montre que des rangs distincts et utiles, sans réintroduire d'« ex æquo ». |
| C1 bis | Le rang **affiché** garde l'ordre (et les égalités éventuelles) de la vue, mais il est renuméroté avec `RANK()` parmi les seules équipes affichées : 1 + nombre d'équipes affichées strictement devant (`displayRanks`, `src/lib/domain/ranking.ts`). La même règle sert aux variations ▲▼ et à « Remontada ». | La base classe les équipes encore à 0 (mises à part) devant une équipe au total négatif. Sans renumérotation, le tableau sautait des numéros (1 à 6, puis 9). L'ordre officiel n'est pas modifié, seule la numérotation se resserre. |
| C2 | Les flèches ▲▼ comparent le rang actuel au rang d'**il y a une heure**, fourni par la fonction SQL `leaderboard_at` (même tri que la vue ; équivalent TypeScript `leaderboardAt` en démo), renuméroté comme à l'écran. « Nouvelle » : l'équipe n'avait aucun point à ce moment. « — » : la compétition a moins d'une heure d'historique. | Une variation calculée depuis le chargement de la page se remettrait à zéro à chaque rafraîchissement. L'heure est l'unité naturelle d'une nuit de code. |
| C3 | La variation s'affiche en texte visible (« ▲ +2 », « = Stable ») et sous forme de phrase pour les lecteurs d'écran (« Gagne 2 places »). La flèche est masquée. | WCAG 1.4.1 : l'information ne passe pas par la seule couleur ou la seule icône. |
| C4 | Avancement d'une équipe = moyenne des pourcentages sur **tous** les défis, ouverts ou non. | La barre se lit « part du concours accomplie » et ne recule pas quand un défi ouvre. |
| C5 | Annonces `aria-live="polite"` : nouveau leader, entrée dans le top 3, exploit débloqué. Elles sont regroupées, au plus 3 messages par annonce et une annonce toutes les 5 s. Une case permet de les couper (préférence mémorisée). | Elles signalent les changements importants sans saturer la synthèse vocale (WCAG 4.1.3). Les autres variations restent lisibles dans le tableau. |
| C6 | Le statut de connexion (`role="status"`) ne contient que l'état, pas l'heure de mise à jour. | Sinon le lecteur d'écran annoncerait l'heure à chaque relecture (toutes les 5 s en démo). |
| C7 | Un bouton « Mettre le direct en pause » fige le classement ; la reprise relit immédiatement. | WCAG 2.2.2 (contenu qui se met à jour automatiquement). |
| C8 | Podium : l'ordre du DOM suit le rang (1, 2, 3) et seule la grille CSS place l'argent à gauche et le bronze à droite. Chaque marche a un texte complet (« 1re place, médaille d'or »). | L'ordre de lecture et de tabulation reste logique (WCAG 1.3.2 et 2.4.3). |
| C9 | Les chiffres à palettes sont décoratifs (`aria-hidden`). Le nombre lisible, avec son unité (« 435 points »), est en texte masqué. | Un lecteur d'écran lirait sinon « 4, 3, 5 ». |

## Gamification

Deux familles de récompenses, volontairement distinctes :

- les **badges officiels**, attribués par le jury en base. Certains rapportent des points (« Premier sang », « Perfectionniste »…).
- les **exploits**, calculés côté frontend à partir des données publiques. Ils ne rapportent **aucun** point et ne modifient jamais le classement officiel.

| Exploit | Règle exacte (`src/lib/domain/achievements.ts`) |
|---|---|
| Coup d'envoi | Équipe du premier événement `challenge` à points positifs de la compétition. Le nom « Premier sang » n'est pas repris : c'est déjà un badge officiel du seed, et on évite la confusion. |
| Série de 3 | Trois événements à points positifs consécutifs dans le journal de la compétition, pour la même équipe, sans qu'une autre équipe marque entre-temps. Les événements négatifs sont ignorés. |
| Remontada | En rejouant le journal événement par événement, l'équipe gagne au moins 3 places par rapport à son plus mauvais rang, compté à partir de ses premiers points. |
| Complétiste | Tous les défis déjà ouverts sont « terminés », avec au moins 2 défis ouverts. |

- **Célébration.** Quand une équipe prend la tête ou entre dans le top 3, un bandeau s'affiche 4 s et des confettis tombent pendant 1,8 s, sans clignotement. Le bandeau est `aria-hidden` : l'information est déjà annoncée une fois dans la région live. Avec `prefers-reduced-motion`, il n'y a pas de confettis.
- **Fiche équipe.** Les 4 exploits sont affichés avec l'état « Débloqué » ou « À débloquer » et leur règle : la progression devient un objectif.

## Gestion des équipes (`/admin`)

| # | Décision | Justification |
|---|---|---|
| G1 | Mot de passe unique `ADMIN_PASSWORD`, puis un cookie httpOnly `SameSite=Strict`, signé HMAC-SHA256 avec une clé dérivée du mot de passe, limité à `/admin`, valable 8 h. Au-delà de 5 échecs par IP, attente de 10 min. En démo sans variable, le mot de passe est `nuit-info-demo`, affiché sur la page. | C'est ce que demande la consigne. Pas de dépendance d'authentification. Changer le mot de passe invalide toutes les sessions. |
| G2 | Le nom saisi à la connexion devient l'`actor` de toutes les écritures. | La base exige un auteur pour chaque événement du journal. |
| G3 | Une clé d'idempotence est générée par formulaire affiché et renouvelée uniquement après un succès. | Un double clic ou une nouvelle tentative réseau ne compte pas deux fois. Après une erreur (transaction annulée), la même clé reste valable. |
| G4 | Suppression : définitive seulement si l'équipe n'a aucun point ni badge. Sinon l'interface explique pourquoi et propose le statut « Inactive ». La confirmation se fait dans un `<dialog>` modal natif, focus sur « Annuler ». Après la suppression, le focus va sur le message « Équipe … supprimée. » de `/admin`. | Le journal est append-only : une équipe avec historique ne peut pas être supprimée. Mettre le focus sur l'action sûre évite une suppression accidentelle. |
| G5 | Validation côté serveur uniquement (`noValidate`). Le récapitulatif d'erreurs (`role="alert"`) contient des liens vers les champs, et le focus va au premier champ en erreur. Le message de succès (`role="status"`) reçoit le focus. | Les bulles natives du navigateur sont mal restituées et ne se mettent pas en forme. Un seul jeu de messages, en français, qui disent comment corriger. |
| G6 | Les défis fermés restent dans les listes mais sont désactivés, avec la mention « fermé ». Le score maximal figure dans le libellé. | On voit tout, mais on ne peut pas soumettre une opération que la base refuserait. |
