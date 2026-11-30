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
