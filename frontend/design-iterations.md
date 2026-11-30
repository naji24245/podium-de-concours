# Boucle de perfectionnement du design

Méthode : à chaque tour, captures de toutes les pages (1366 et 375 px, clair et sombre), des états vide et erreur (`DEMO_SCENARIO=debut`, base injoignable) et d'un état animé (« nouveau leader »). Un sous-agent critique, qui n'a pas vu le travail, note chaque page sur la grille de 11 critères avec `design-references.md`, puis classe les 10 défauts les plus visibles. On les corrige du plus visible au moins visible, puis on recommence.

Critères : C1 hiérarchie · C2 typographie · C3 espacement · C4 couleur et profondeur · C5 podium « wow » / visuel principal · C6 lisibilité des données · C7 micro-interactions · C8 états vides, chargement, erreur · C9 mobile · C10 cohérence · C11 finition.

## Tour 1 : état de départ (refonte « Le Direct »)

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 7,5 | 7 | 6,5 | 7 | 6,5 | 7,5 | 7 | 6,5 | 5,5 | 8 | 6,5 | 6,9 |
| equipe | 7,5 | 7 | 7 | 6 | 7 | 7 | 5,5 | 6,5 | 5 | 8 | 6,5 | 6,7 |
| admin-connexion | 6 | 7 | 6 | 5,5 | 4,5 | 6,5 | 6 | 6 | 7 | 7,5 | 6 | 6,2 |
| admin | 6,5 | 7 | 6,5 | 5,5 | 5 | 7 | 5,5 | 6 | 3,5 | 7,5 | 5 | 6,0 |
| admin-equipe | 6,5 | 7 | 6 | 5,5 | 5 | 7 | 5,5 | 6 | 7 | 7,5 | 5,5 | 6,2 |
| accessibilite | 6 | 6,5 | 6 | 5 | 4 | 7 | 5 | 6 | 6,5 | 7 | 6 | 5,9 |
| 404 | 7 | 7,5 | 6,5 | 6 | 6,5 | 7 | 6 | 6 | 7 | 8 | 7 | 6,8 |
| etats | 6 | 6,5 | 6 | 5 | 6 | 5 | 5,5 | 4,5 | 6 | 7 | 4,5 | 5,6 |

Défauts relevés (par impact) :
1. Régie à 375 px : la page déborde (409 px), colonne Points coupée.
2. Bandeau « Nouveau leader » sur mobile : il masque le leader qu'il annonce.
3. Classement à 375 px : en-tête de 640 px, podium sous la ligne de flottaison.
4. État vide : « 0 équipe », « Les 0 derniers points », tableau vide sous 7 en-têtes.
5. État d'erreur : grand vide, aucune trace du dernier état connu.
6. Podium : noms qui flottent, pas de halo ni d'arêtes éclairées, faisceau sur le 3e.
7. Tableau : colonne Exploits presque vide, avancement en doublon.
8. Fiche équipe à 375 px : tableau des défis réduit à 2 colonnes.
9. Régie : formulaires de hauteurs inégales, `select` et sélecteur de couleur natifs.
10. Déclaration : mur de texte étroit, grand vide à droite.

Corrections : voir le commit du tour 1.

## Tour 2

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 7,5 | 7 | 6,5 | 7,5 | 7,5 | 7 | 6,5 | 7 | 6 | 7,5 | 6,5 | 7,0 |
| equipe | 7 | 6,5 | 6 | 6 | 7 | 5 | 5,5 | 6 | 6,5 | 7 | 5 | 6,2 |
| admin-connexion | 7 | 7 | 7 | 6,5 | 6 | 7 | 6,5 | 6,5 | 7 | 7,5 | 6,5 | 6,8 |
| admin | 6,5 | 6,5 | 5,5 | 6 | 5 | 6,5 | 5,5 | 6 | 6,5 | 7 | 5 | 6,0 |
| admin-equipe | 6,5 | 7 | 6,5 | 6 | 5 | 7 | 5,5 | 6 | 7 | 7 | 5 | 6,2 |
| accessibilite | 6,5 | 7 | 6 | 5,5 | 4,5 | 7,5 | 6 | 6 | 7 | 6,5 | 6,5 | 6,3 |
| 404 | 7,5 | 7,5 | 6 | 7 | 7 | 7 | 6 | 7 | 6 | 7,5 | 6 | 6,8 |
| etats | 7 | 7 | 6 | 7 | 7 | 7 | 6 | 7,5 | 6,5 | 7,5 | 6 | 6,9 |

Défauts relevés :
1. Fiche équipe : jauges d'avancement qui paraissent vides (rayures trop pâles ; le remplissage était bien là).
2. Animation sur téléphone : confettis sur les contrôles, nom du leader coupé par une ellipse.
3. Erreur et 404 : bande vide entre la scène et le pied de page.
4. Régie : cartes mal alignées (titre sur 2 lignes, trou au-dessus du bouton).
5. Boutons radio et sélecteur de couleur natifs.
6. Tableau sur téléphone : lignes de 70 à 100 px, pictogramme seul sur une 3e ligne ; noms du podium plus petits que les points.
7. Tableau sur ordinateur : vide entre nom et points, pourcentage décalé, liserés d'équipe invisibles sur fond nuit.
8. Note de départage et lien des exploits qui flottent hors conteneur.
9. Déclaration : 550 px vides à droite.
10. Fiche équipe : tous les chiffres au même poids ; badges officiels sans visuel ; guillemet orphelin dans l'historique.

## Tour 3

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 7,5 | 7 | 6,5 | 7,5 | 7 | 6,5 | 7,5 | 7 | 5 | 8 | 6,5 | 6,9 |
| equipe | 8 | 7,5 | 6 | 7 | 8 | 6 | 6,5 | 7 | 7,5 | 8 | 6 | 7,1 |
| admin-connexion | 7,5 | 7,5 | 7,5 | 6,5 | 6 | 7,5 | 7 | 7 | 8 | 8 | 7,5 | 7,3 |
| admin | 7 | 7 | 6,5 | 6 | 5,5 | 7 | 7 | 6,5 | 7,5 | 8 | 6 | 6,7 |
| admin-equipe | 7 | 7 | 6 | 6 | 5 | 7 | 7 | 6,5 | 7 | 8 | 6 | 6,6 |
| accessibilite | 7,5 | 7 | 7 | 6 | 5,5 | 7,5 | 6,5 | 7 | 7,5 | 8 | 7,5 | 7,0 |
| 404 | 7,5 | 8 | 6 | 7,5 | 7,5 | 7 | 6 | 7 | 7 | 7,5 | 5 | 6,9 |
| etats | 7,5 | 7,5 | 7 | 7,5 | 7,5 | 7,5 | 6,5 | 8 | 7 | 8 | 6,5 | 7,3 |

Défauts relevés :
1. Classement sur téléphone : tableau coupé, noms sur deux lignes : il faut une vraie liste.
2. Fiche équipe : jauges vides sur ordinateur. Cause trouvée : artefact de capture (la capture pleine page change la largeur un instant, le tableau `hidden sm:block` est réaffiché et l'animation repart). Captures refaites avec une fenêtre de la hauteur de la page.
3. 404 en sombre : texte du bouton illisible (`.stage a` écrasait la couleur du bouton). Vrai défaut de contraste, non détecté par axe (fond porté par un pseudo-élément).
4. Animation sur téléphone : le bandeau laisse dépasser le titre « Podium », nom du leader coupé en trois.
5. Podium : marches trop larges, 1er pas assez haut, halo faible, pied de scène qui coupe net.
6. Tableau : deux titres empilés, colonne Évolution trop large, progression lue en trois endroits.
7. 404 et erreur : bande vide avant le pied de page (marge du pied de page).
8. Fiche équipe : colonne de droite vide sous l'historique.
9. Couleur d'équipe : « Autre couleur : » coupé ; colonne d'action sans en-tête.
10. Modification d'équipe : cartes déséquilibrées, guillemet orphelin ; bouton de thème dont l'état ne se voit pas.

Corrections du tour 3 appliquées (liste mobile du classement, contraste du bouton 404 et test associé, podium resserré, pied de scène, historique fixe, couleur d'équipe, bouton de thème à état visible). Boucle mise en pause à la demande le 30/11 : ces corrections n'ont pas encore été notées par le critique (prochain tour = tour 4).

## Tour 4 (reprise, classement prioritaire)

Nouvelle règle : seule la page classement est notée (1366 et 375 px, clair et sombre, animation « nouveau leader »). Pour chaque critère sous 8, on cherche la cause structurelle et on refait la partie concernée. Le critique est un sous-agent neuf à chaque tour.

Note de départ (état du tour 3) :

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 6,5 | 6 | 6 | 6,5 | 7,5 | 7 | 6 | 6 | 6,5 | 6 | 6 | 6,9 |

Causes structurelles et refontes :
- C1/C9 : en-tête de trois étages (330 px) → titre et compétition sur une ligne, barre de contexte d'une ligne, titre « Podium » masqué : le podium tient dans le premier écran.
- C4 : thème clair inexistant (scène toujours nuit) → scène qui suit le thème (jetons `--scene*`), plateau clair éclairé, fondu vers la page au lieu d'un bord net.
- C2 : trois voix d'affichage, tailles de titres incohérentes → une seule voix, échelle à cinq niveaux.
- C3/C8 : tableau pleine largeur avec du vide, fil en zigzag sur deux colonnes → grille tableau + colonne latérale, fil sur une colonne limité à 6 entrées.
- C6 : trois signaux de couleur par ligne, chiffres en italique → lignes-surfaces neutres, points droits tabulaires, colonnes Défis / Avancement.
- C7 : l'échange de marches n'était pas visible (même bloc qui changeait de `layoutId`, animation CSS d'entrée qui écrasait la transformation de Motion) → bloc par équipe (`key`), entrée CSS retirée après 1,6 s, vol du leader seul au premier plan, couronne, éclat, compteur depuis l'ancien total, bandeau en volet.

## Tour 5

Note de l'état du tour 4 (nouveau critique) :

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 7 | 7 | 6,5 | 7 | 7 | 7,5 | 7 | 6,5 | 7 | 7,5 | 6,5 | 7,0 |

Causes structurelles et refontes :
- C5/C11 : marches « coupées » par des reflets sombres marche par marche → sol elliptique éclairé et ligne d'horizon communs, marches plus hautes (184 / 128 / 100 px), numéro en grand, métal en bas de marche.
- C7 : temps qui se chevauchent → l'équipe passe au-dessus des marches pendant le vol, confettis à 0,65 s (après le vol), bande réservée plus haute pour le bandeau, étiquette « À l'antenne » gardée sur téléphone.
- C1/C9 : outils trop lourds avant le spectacle → titre plus discret (44 px), annonces en bouton bascule (icône sur téléphone), pastille courte sur téléphone, dates masquées sur téléphone, bandeau démo sur une ligne.
- C2 : six tailles d'affichage → 44 / 28 / 20 pour les textes, 56 / 36 / 22 pour les chiffres ; libellés à 13 px minimum ; noms du podium sur une ligne (ordinateur).
- C3/C8 : colonnes déséquilibrées, fil étroit à hauteurs irrégulières → colonne de 24 rem, lignes du fil sur deux rangs (heure, équipe, points / détail pleine largeur), équipes en attente sous le tableau, règles regroupées dans « Comment lire le classement ? ».
- C4 : faisceaux colorés en clair → plateau clair éclairé par un halo blanc et un halo doré, or plus chaud (`#8A5C00`).
- C6/C10 : Évolution en texte et en pastilles mélangés → une seule pastille ; pourcentages à 14 px ; interrupteur visuel sur le bouton de thème.

## Tour 6

Note de l'état du tour 5 :

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 7,5 | 7,5 | 7 | 7,5 | 7 | 7,5 | 8 | 7 | 7,5 | 8 | 7 | 7,4 |

Causes structurelles et refontes :
- C1 : poids des boutons sans rapport avec leur rôle (utilitaires en pavés pleins, rangs 4 à 7 plus lourds que le top 3) → états « activé » en contour accentué et fond teinté ; rangs 4+ en simple contour, métal plein réservé au top 3.
- C2 : noms du podium en police d'affichage condensée (12 px sur téléphone) → noms en police de texte grasse (13 à 22 px) ; l'affichage est réservé aux titres et aux chiffres.
- C3 : piles tassées au-dessus des marches → espacements sur une grille de 8 px (avatar 8 px, écart au 1er 20 px de la marche).
- C4/C5 : en clair, la scène et l'argent disparaissaient ; marches plates → sol en ombre bleu nuit en clair, argent plus soutenu, face latérale de 12 px et ombre portée à la teinte du métal, avatars agrandis (92 / 64 px), mentions « Or / Argent / Bronze » retirées (le rang et la médaille restent lus).
- C6 : « 0/5 défis » face à « 56 % » semblait contradictoire → une colonne « Progression » (défis terminés + avancement moyen sur une barre, expliqués dans la légende) ; « Stable » réduit à « = » (lu « Stable »).
- C8 : heures non alignées → colonne d'heure fixe de 48 px, lignes de 56 px, avatars de 40 px.
- C9 : saut de mise en page quand un nom long prend la tête, icônes seules → deux lignes réservées au nom, libellés courts visibles (« Pause », « Annoncer »), gerbe de confettis proportionnelle à l'écran.
- C10 : bouton « Comment lire » rectangulaire → même forme en biais que les autres boutons.

## Tour 7 (dernier tour de correction)

Note de l'état du tour 6 :

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 8 | 7,5 | 7,5 | 7,5 | 8 | 7,5 | 8 | 7,5 | 8 | 7,5 | 7 | 7,6 |

Causes structurelles et refontes :
- C6 : une colonne qui portait deux mesures (défis terminés et avancement moyen) et aucun écart au leader → colonnes « Défis » (1/5) et « Écart » (points de retard, à côté des points, comme une tour de chronométrage) ; l'avancement défi par défi reste sur la fiche équipe.
- C4/C10 : accent qui changeait de couleur selon le thème, argent plus lumineux que l'or en sombre, couture de la trame → état activé des utilitaires en orange dans les deux thèmes, argent plafonné en sombre, trame masquée en fondu.
- C2/C10 : noms en police neutre plus faibles que les scores, chiffres italiques sur le podium et droits dans le tableau → noms en police d'affichage droite, une seule voix pour tous les points.
- C8 : fil posé à nu à côté de lignes-cartes → fil sur la même surface, entrées de hauteur constante (détail sur une ligne), 6 entrées ; pastilles de points en police de texte (signe lisible).
- C7/C11 : texte déformé et collision avec la marche pendant le vol, confettis sur les scores → vol en position seulement, seul l'avatar vole (nom et score apparaissent à l'arrivée), confettis derrière les équipes, bande du bandeau aérée (16 px au-dessus et au-dessous).
- C9 : « = · » orphelin sur téléphone → la variation n'est affichée que si elle existe.

## Note finale (état du tour 7)

| Page | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 | C9 | C10 | C11 | Moy. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classement | 7,5 | 7,5 | 7 | 7,5 | 7,5 | 8 | 7,5 | 7 | 7,5 | 8 | 7 | 7,45 |

Objectif (8,5 de moyenne, aucun critère sous 8) non atteint en 4 tours : la note passe de 6,9 à 7,4-7,6 dès le tour 5, puis plafonne. Chaque critique est un sous-agent neuf, et deux critiques successifs se contredisent sur plusieurs points (police des noms du podium, bande réservée au bandeau, colonne de progression). Pistes restantes signalées par le dernier critique : bloc de l'équipe posé sur l'arête de la marche, avatar du 1er plus grand, mise à jour des écarts et de la liste retardée jusqu'à l'arrivée du leader, « En attente » en liste compacte dans la colonne latérale.

## Harmonisation des autres pages (cohérence uniquement)

- Fiche équipe : nom en italique étroite (même voix que les autres titres), lueur de l'équipe rétablie sur le plateau clair.
- Toutes les scènes se fondent dans la page (plus de bord net sous la bande de titre).
- Tableaux (fiche, gestion) : surface posée avec ombre douce, comme les lignes du classement, à la place du filet bleu.
- Jauges : barre pleine et fine partout, comme dans le classement.
- Déjà communs grâce aux composants partagés : échelle de titres, badges de rang, pastilles de points, bouton de thème, boutons repliables en biais.
- Captures de `design-previews/` mises à jour (1366 et 375 px, clair et sombre, et l'animation « nouveau leader »).
