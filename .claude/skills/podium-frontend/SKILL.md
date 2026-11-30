---
name: podium-frontend
description: Règles frontend du projet Podium de concours. À utiliser pour toute page ou composant de l'interface (classement, podium, fiches d'équipe, gestion des équipes, déclaration d'accessibilité).
---

# Contexte
Défi BDE Miage Paris Cité (Nuit de l'Info) : gamification avec classement en temps réel.
Stack : Next.js 16 (App Router) + React 19 + TypeScript strict + Tailwind CSS 4 + Supabase (lecture anon + Realtime).
Le jury note la gamification, le temps réel et surtout l'accessibilité WCAG 2.2 AA.

# Architecture (à respecter)
- `frontend/` est la seule application livrée. Sauf mention contraire, les chemins et commandes ci-dessous sont relatifs à `frontend/`.
- `backend/` : uniquement de NOUVELLES migrations dans `backend/supabase/migrations/` (horodatées, après les existantes). Ne jamais modifier une migration existante.
  Après une migration : régénérer les types (`npm run db:types` dans `backend/`), copier `backend/src/types/database.ts` dans `frontend/src/types/database.ts`, puis `npm run db:check`.
  Un besoin qui ne peut pas être traité tout de suite va dans `frontend/BACKEND_REQUESTS.md` (SQL proposé et raison), avec un contournement côté frontend.
- Données : passer par `reader` / `writer` de `src/lib/data` (Supabase ou mode démo). Pas d'appel Supabase direct dans les pages.
- Le mode démo (`src/lib/data/demo/`) doit garder les mêmes règles que la base : journal append-only, meilleur score, idempotence, gel, équipe inactive, défi fermé.
- L'ordre affiché est TOUJOURS celui de la vue `leaderboard` (points, puis défis terminés, puis ancienneté du score), renuméroté avec `displayRanks` parmi les équipes affichées (pas de saut de numéro). Pas de notion d'« ex æquo ».
- Variations ▲▼ : fonction SQL `leaderboard_at` (équivalent démo : `leaderboardAt`), via `loadLive()`.
- Tester le mode Supabase : `npm run supabase:local` (Docker requis) puis `npm run test:e2e` (projet « supabase »).
- Écritures : uniquement par les Server Actions de `src/app/admin/actions.ts`, avec la session admin vérifiée. `service_role` reste confiné à `src/lib/supabase/service.ts` (`server-only`).
- Une clé d'idempotence par formulaire affiché, renouvelée seulement après un succès.

# Règles d'interface
- Interface en français. Typographie : Anybody italique 850 (titres et chiffres, axe de largeur `font-stretch`), Lexend (texte).
- Couleurs : uniquement les jetons de `src/app/globals.css` (blocs `tokens:light` / `tokens:dark` + jetons de scène). Toute nouvelle paire texte/fond s'ajoute à `scripts/check-contrast.mjs`.
- Identité « Le Direct » (retransmission e-sport, voir DESIGN.md) :
  - chaque page ouvre sur une scène sombre (`.stage.on-stage`, `PageStage` pour les pages secondaires) ; le contenu suit dans un `.container` (le `<main>` est pleine largeur) ;
  - le podium est le seul élément spectaculaire ; le reste en listes « registre » (`.ledger`, `.feed`), pas de grilles de cartes ;
  - signature : coupe en biais (`--slant`) et coin coupé (`--cut`), le biais sur un pseudo-élément pour garder un focus rectangulaire.
- Mouvement : `motion/react` sous `MotionConfig reducedMotion="user"` ; courbes `--ease-out` / `--ease-in-out` ; jamais `ease-in`, `scale(0)`, `transition: all` ni boucle infinie ; animer seulement `transform` et `opacity` ; survols sous `@media (hover: hover) and (pointer: fine)`. Chaque animation CSS a sa variante `prefers-reduced-motion` (fondu court ou rien).
- Nombres animés : `AnimatedNumber` (visuel `aria-hidden` + texte masqué avec l'unité). Pictogrammes : `lucide-react`, `aria-hidden`.

# Accessibilité WCAG 2.2 AA (obligatoire)
- HTML sémantique, un seul `h1` par page, zones header/nav/main/footer, lien « Aller au contenu ».
- Tableaux de données : vrai `<table>`, `<caption>`, `<th scope>`, nom de l'équipe en en-tête de ligne, zone défilable `role="region"` + `tabIndex={0}` + nom (et `position: relative` pour les textes `.sr-only`).
- Jamais d'information par la seule couleur ou icône : flèches ▲▼ avec texte, statuts écrits, pourcentages écrits.
- Éléments décoratifs (`aria-hidden`) : avatars en initiales, compteurs animés (avec texte masqué « N points »), pictogrammes, couronne.
- Temps réel :
  - une seule région `aria-live="polite"` sur le classement, annonces regroupées (au plus 1 toutes les 5 s) et désactivables ;
  - `role="status"` uniquement pour l'état de connexion ;
  - bouton de pause du direct (WCAG 2.2.2).
- `prefers-reduced-motion` : pas de déplacement ni de compteur, seulement de courts fondus ; pas de clignotement ; confettis < 2 s.
- Clavier : tout est atteignable, focus visible (contour 3 px), ordre du DOM = ordre logique (le podium suit le rang dans le DOM).
- Cibles ≥ 24 × 24 px (44 px pour les boutons et liens de navigation).
- Formulaires :
  - `<label>` visible, aide et erreur reliées par `aria-describedby`, `aria-invalid` ;
  - validation serveur (`noValidate`), récapitulatif d'erreurs avec liens, focus sur la première erreur ;
  - succès en `role="status"`, focalisé ;
  - confirmation des suppressions dans un `<dialog>` natif, focus sur « Annuler ».
- 320 px sans défilement horizontal de la page, zoom 200 % sans perte.

# Vérifications avant chaque commit
- `npm run lint`, `npm run typecheck`, `npm run check:contrast`, `npm run build`.
- `npm run test:e2e` (Playwright + axe : zéro violation wcag2a/wcag2aa/wcag21a/wcag21aa/wcag22aa, clair et sombre). Ajouter un test axe pour toute nouvelle page.
- Tester chaque nouvelle page avec agent-browser : clavier, clair et sombre, 1366 px, 375 px et 320 px. Mettre à jour `design-previews/` après un changement visuel (8 captures au plus, compressées, voir son README).
- Commits en conventional commits, en français.
