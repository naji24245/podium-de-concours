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

## Identité visuelle : « Le Direct »

> Refonte du 30/11 : les choix visuels précédents (tableau de départs à palettes, Atkinson Hyperlegible / Barlow Condensed, ambre) sont abandonnés. Les règles d'accessibilité, fonctionnelles et de données ci-dessous ne changent pas. Captures avant/après : `design-previews/`.

Le sujet : des étudiants qui codent toute une nuit, un classement projeté dans la salle et suivi sur téléphone. Le classement est une **retransmission e-sport en direct** : un plateau sombre sous des projecteurs, un podium en métal, une tour de chronométrage comme dans un overlay de course ou de tournoi. L'énergie vient du mouvement et de la coupe en biais, pas de la quantité de décor.

**Inspirations** (leaderboards de jeux et de sport en direct) : la tour de chronométrage de la F1 (liseré couleur d'équipe, rang en pastille, lignes qui glissent), les overlays de tournois e-sport (bandeaux en parallélogramme, « EN DIRECT »), les podiums de fin de partie des jeux de course (marches qui montent, or qui brille).

| Rôle | Clair | Sombre |
|---|---|---|
| Fond de page | `#EDF0F9` | `#0A0D24` |
| Surface (tableaux, panneaux) | `#FFFFFF` | `#13183D` |
| Encre / texte secondaire | `#0F1535` / `#4A5276` | `#EEF0FF` / `#A9B0D9` |
| Lien, bouton, focus | `#2A3FD4` (focus identique) | `#9DB0FF` (focus `#FF8A4C`) |
| Montée / descente | `#12703F` / `#B4231A` | `#5FD99A` / `#FF8E86` |
| Scène (`--scene*`) | plateau clair `#E6EBFA`, texte `#0F1535` / `#434C72`, or texte `#7D4F00` | nuit `#12163A`, texte `#F3F4FF` / `#B8BDE6`, or `#F2C14E` |
| Bandeaux « à l'antenne » (en-tête, annonce) | nuit `#12163A`, texte `#F3F4FF` | idem |
| Accents de scène | « flare » `#FF8A4C`, « signal » `#8FA3FF` | idem |
| Métaux or / argent / bronze | `#F2C14E` / `#CFD5E8` / `#E0915A`, texte `#12163A` | idem |

- **Scène.** Toutes les pages ouvrent sur une bande de scène pleine largeur (`.stage`) : projecteurs en dégradés coniques, trame fine de balayage, liseré orange sous l'en-tête. Le classement y place titre, état du direct et podium ; les autres pages (fiche équipe, gestion, déclaration, 404, erreur) y posent leur `h1` via `PageStage`. Depuis le tour 4 de la boucle de design, la scène suit le thème : plateau clair éclairé par le haut (halo blanc, ombres portées bleutées sous les marches) en thème clair, nuit en thème sombre. Justification : une scène toujours sombre laissait le thème clair sans existence au-dessus de la ligne de flottaison (note du critique : 5/10 en couleur et profondeur). Les bandeaux « à l'antenne » (en-tête, annonce du nouveau leader) restent nuit dans les deux thèmes : c'est l'habillage télé. Les jetons `--stage*` sont redéfinis sur `.stage` à partir des jetons `--scene*`, vérifiés par `check:contrast`.
- **Classement, tour 4.** En-tête compact (titre et compétition sur une ligne, barre de contexte du direct d'une ligne, titre « Podium » réservé aux lecteurs d'écran) : le podium tient dans le premier écran à 1366 × 800 et 375 × 812. Sous la scène, tableau à gauche et colonne latérale de 21 rem (fil d'activité limité à 6 entrées avec « Afficher les N autres », équipes en attente en carte compacte). Lignes du tableau en surfaces posées (4 px d'écart, ombre), sans liseré de couleur ; points en chiffres droits tabulaires, à droite ; colonnes Défis et Avancement séparées. Une seule voix d'affichage (Anybody italique à 72-80 % de largeur), échelle de titres resserrée (h1 34→54 px, h2 23→28 px). Nouveau leader : l'équipe vole seule vers la 1re marche, au premier plan ; la couronne retombe, un éclat balaie l'or, le compteur repart de l'ancien total, le bandeau se déploie en volet dans une bande réservée, puis l'ancien leader réapparaît en fondu.
- **Typographie.**
  - **Anybody** (variable, axe de largeur) en italique 850 pour les titres et les chiffres : la largeur sert d'outil expressif (64 % pour les titres de section, 100–120 % pour le nom du leader et la marque), l'italique donne la vitesse.
  - **Lexend** pour le texte : conçue pour la fluidité de lecture, chiffres nets, 16 px par défaut.
  - Next.js a les métriques des deux polices : polices de secours ajustées, pas de décalage au chargement, pas d'avertissement au build.
  - Chiffres tabulaires partout où des nombres s'alignent (`.tnum`, tableaux).
- **Signature : la coupe en biais.** Boutons, pastilles de rang, étiquettes ▲▼, points du fil et barres d'avancement sont des parallélogrammes (`--slant: -12deg`) ; panneaux et avatars ont un coin coupé (`--cut`). Le biais est porté par un pseudo-élément pour que le contour de focus reste un rectangle net.
- **Le podium est l'élément spectaculaire.** Marches en métal avec face supérieure en relief, grand rang italique, couronne sur le leader, nom du leader plus large, points en or. Tout le reste (tableau, fil, formulaires) reste aligné à gauche, en listes « registre » séparées par un filet, sans grilles de cartes.
- **Tour de chronométrage.** Chaque ligne porte un liseré à la couleur de l'équipe ; le rang est une pastille en biais, en métal pour le top 3 ; les points sont en Anybody.
- **Mouvement** (règles du skill `animate`) :
  - un seul moment orchestré au chargement : les marches montent dans l'ordre 2, 1, 3, les équipes apparaissent, un reflet passe sur l'or ;
  - points qui montent (`AnimatedNumber`, 750 ms, ease-out) au premier affichage et à chaque changement ;
  - changement de rang : la ligne glisse vers sa nouvelle place (Motion `layout`, 450 ms, ease-in-out fort) ; au podium, l'équipe « vole » vers sa nouvelle marche (`layoutId`, ressort sans rebond marqué) ;
  - ligne mise à jour : teinte « signal » et reflet qui la balaie ; l'étiquette ▲▼ fait un léger « pop » ;
  - entrée dans le top 3 : bandeau et confettis (< 2 s) ;
  - courbes `--ease-out` et `--ease-in-out`, jamais d'`ease-in`, jamais de `scale(0)`, uniquement `transform` et `opacity`, aucune boucle infinie, survols limités à `(hover: hover) and (pointer: fine)` ;
  - `prefers-reduced-motion` : `MotionConfig reducedMotion="user"` coupe les déplacements, les compteurs affichent directement la valeur, les entrées deviennent de courts fondus, pas de confettis.
- **Bibliothèques** : `motion` 14.14.0 (animations de mise en page), `lucide-react` 1.73.0 (pictogrammes, toujours `aria-hidden`), versions exactes.
- **Contraste vérifié automatiquement** (`npm run check:contrast`, 96 paires) : ≥ 4.5:1 pour le texte et ≥ 3:1 pour les composants, dans les deux thèmes, y compris le texte sur métal, les étiquettes teintées et la ligne mise à jour.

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
| C9 | Les compteurs animés sont décoratifs (`aria-hidden`) : le nombre lisible, avec son unité (« 435 points »), est en texte masqué et ne change qu'une fois, à la valeur finale. | Un lecteur d'écran lirait sinon chaque valeur intermédiaire du compteur. |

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

### Classement, pistes finales (après le tour 7)

- **Équipe posée sur l'arête de sa marche** : l'écart au 1er est gravé sur la face de la marche (encre de marche, gras), le bloc avatar, nom et score repose directement sur le dessus éclairé.
- **Avatar du leader agrandi** : 7 rem sur ordinateur, 3,5 rem sur mobile, pour que la 1re place domine sans compter sur la seule hauteur de marche.
- **Un temps à la fois** : quand un nouveau leader vole vers la 1re marche, le tableau, le fil, les écarts et « En attente » gardent l'ancien état pendant 900 ms, puis se mettent à jour à l'arrivée. Sans animation (prefers-reduced-motion), la mise à jour est immédiate.
- **« En attente » dans la colonne latérale**, sous le fil, en liste compacte (une ligne par équipe, statut à droite) : les deux colonnes s'équilibrent.
