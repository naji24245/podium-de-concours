# Références de design

Étude faite le 30/11/2026 avec agent-browser, sur des pages réelles. On note les principes qui rendent ces interfaces excellentes, pas des éléments à copier : aucun logo, aucune couleur de marque, aucune mise en page n'est reprise.

## Références étudiées

| # | Référence | Ce qu'on en retient |
|---|---|---|
| 1 | **LoL Esports** (Riot), calendrier et « Global Power Rankings » | Classement compact en colonne latérale : rang, logo, sigle, une ligne de 56 px, filet fin entre les lignes. Les états vides sont de vraies cartes (« No Matches Scheduled Today » + une phrase d'aide), pas une ligne de texte perdue. |
| 2 | **VALORANT Esports** (Riot) | Frise de saison en haut : passé (coche), présent (point rouge, fond teinté, mention « NOW »), futur (cercle vide). L'état en direct se lit par la forme et la position, pas seulement par la couleur. Un seul accent chaud sur fond quasi noir ; textures très discrètes derrière le titre. |
| 3 | **Formula 1**, classement pilotes et bandeau de course | Barre de contexte sous la navigation (manche, dates, heure locale et heure du circuit) : le direct est daté et localisé en permanence. Tableau très aéré, nombres alignés à droite, pastille de couleur d'écurie devant le nom : la couleur d'équipe est un repère, pas un fond. |
| 4 | **Tour de chronométrage F1** (habillage TV, observé sur les bandeaux du site) | Lignes de hauteur fixe, position en chiffres gras, liseré couleur d'équipe, écarts au leader en petit à droite. Le mouvement *est* l'information : une ligne monte ou descend, rien ne bouge sans raison. |
| 5 | **Kaggle**, leaderboard de compétition | Lisibilité maximale : colonnes peu nombreuses, score aligné à droite, en-tête de tableau discret. Mais tout est plat et gris : aucune hiérarchie entre le 1er et le 100e. C'est le contre-exemple de l'énergie qu'on veut. |
| 6 | **Dribbble, « Tournament leaderboard »** (tableau e-sport sombre) | Chaque ligne est une surface légèrement surélevée sur le fond (pas seulement séparée par un filet), avec un rang à gauche, un logo d'équipe, une flèche de tendance colorée. Densité forte mais lisible grâce à un rythme vertical strict. |
| 7 | **Dribbble, « Gaming Leaderboard »** (podium violet) | Le podium vit dans une scène : halo radial derrière le 1er, arêtes supérieures des marches éclairées (lueur fine), grands numéros en filigrane dans les marches, couronne au-dessus du leader. Sous le podium, une carte « votre position » relie le spectacle aux données. |
| 8 | **Dribbble, « M7 Arena »** et sélection Awwwards Sports | Le rang 1 est plus haut et plus grand que les 2e et 3e ; la couleur du métal est reprise dans le titre du rang. Sur Awwwards, les meilleurs sites sportifs osent une typographie très grande et un seul visuel fort par écran. |

## Principes extraits

### Hiérarchie
- **Un seul héros par écran.** Le podium est le spectacle ; tout ce qui est en dessous redevient un outil de lecture.
- **Le 1er doit être visiblement au-dessus** : plus haut, plus grand, éclairé. Le 2e et le 3e sont nettement en retrait, le reste du classement encore plus.
- **Le contexte du direct est toujours visible** (F1, VALORANT) : ce qui est en cours, depuis quand, mis à jour quand.

### Densité et espacement
- Lignes de tableau de **hauteur constante** (56 à 64 px sur ordinateur), sur une grille de 4/8 px.
- Peu de colonnes, chacune justifiée ; nombres **alignés à droite** et en chiffres tabulaires.
- Les blocs secondaires (fil, équipes en attente) suivent le même rythme vertical que le tableau.

### Typographie
- Une police d'affichage expressive pour titres et chiffres, une police neutre et lisible pour le reste.
- **Peu de tailles** : 4 ou 5 niveaux, pas plus. Les titres de section sont nettement plus petits que le titre de page.
- Les grands chiffres portent l'émotion (points, rangs) ; les libellés restent petits et calmes.

### Couleur et profondeur
- Fond sombre qui n'est jamais un aplat : dégradés radiaux très doux, halos, texture fine à faible opacité.
- **Lumière plutôt qu'ombres grises** : arêtes éclairées, halo derrière le leader, surfaces légèrement surélevées.
- Un accent chaud principal, les métaux réservés au podium et au top 3, la couleur d'équipe en **liseré ou pastille**, jamais en grand fond.
- En thème clair, la même logique de profondeur : surfaces blanches sur fond teinté, ombres colorées très légères plutôt que des bordures partout.

### Mouvement
- Le mouvement **est** l'information : changement de place, points qui montent, entrée dans le top 3.
- Un seul moment orchestré au chargement ; rien ne tourne en boucle ; tout se coupe avec `prefers-reduced-motion`.

### États
- État vide = une carte avec un titre et une phrase qui dit quoi attendre (Riot) ; le podium vide garde sa scène, avec des places « à prendre ».
- État d'erreur = même plateau que le reste, une action claire.

### Mobile
- Pas de tableau écrasé : sur téléphone, le classement devient une liste de lignes compactes (rang, équipe, points, tendance), le détail est sur la fiche équipe.
- Le podium reste le héros mais tient dans le premier écran.
