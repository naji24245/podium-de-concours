# Podium de concours — Nuit de l'Info

Défi proposé par le BDE Miage Paris Cité : gamifier le défi principal avec une interface de gestion des équipes et un classement en temps réel, dans le respect de WCAG 2.2 AA.

| Dossier | Contenu |
|---|---|
| [`backend/`](backend/README.md) | Base Supabase : migrations, vues, fonctions métier, seed, vérifications (`npm run db:check`). |
| [`frontend/`](frontend/) | L'application Next.js livrée : classement en direct, fiches d'équipe, gestion, déclaration d'accessibilité. |

## Frontend

Stack : Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, supabase-js 2 (lecture et Realtime).

### Pages

| Route | Contenu |
|---|---|
| `/` | Classement en direct : podium animé du top 3, tableau complet (rang, points, évolution sur 1 h, défis, avancement, exploits), fil d'activité, équipes en attente. |
| `/equipes/[id]` | Fiche d'une équipe : progression par défi, exploits, badges officiels, membres, historique des points. |
| `/admin` | Gestion protégée par mot de passe : scores, progression, bonus et pénalités, création, modification et suppression d'équipes. |
| `/accessibilite` | Déclaration d'accessibilité. |

### Installation

Prérequis : Node.js ≥ 22.9.

```bash
cd frontend
npm install
cp .env.example .env.local   # facultatif : sans clés Supabase, l'app démarre en mode démo
npm run dev                  # http://localhost:3000
```

### Variables d'environnement

Elles sont toutes décrites dans [`frontend/.env.example`](frontend/.env.example).

| Variable | Où | Rôle |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | navigateur + serveur | URL du projet Supabase. Absente : **mode démo**. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | navigateur + serveur | Clé anon (lecture seule grâce à la RLS) et temps réel. |
| `SUPABASE_SERVICE_ROLE_KEY` | serveur uniquement | Écritures de `/admin` via les fonctions métier. Jamais envoyée au navigateur (`server-only`). |
| `SUPABASE_URL` | serveur | Facultatif, par défaut `NEXT_PUBLIC_SUPABASE_URL`. |
| `ADMIN_PASSWORD` | serveur | Mot de passe de `/admin`. En mode démo, il vaut `nuit-info-demo` par défaut. |
| `COMPETITION_SLUG` | serveur | Facultatif : la compétition affichée sur `/`. Par défaut, celle qui est en cours. |
| `NEXT_PUBLIC_ACCESSIBILITY_CONTACT` | navigateur | Adresse de contact de la déclaration d'accessibilité. |

**Mode démo.** Sans clés Supabase, l'application tourne sur des données en mémoire reprises de `backend/supabase/seed.sql`. Elles suivent les mêmes règles que la base. Une simulation de jurys ajoute un score toutes les 20 à 45 s, et `DEMO_SIMULATION=0` la coupe. `DEMO_SCENARIO=debut` démarre sur une soirée vierge (aucun point), pour voir les états vides. Un bandeau « Mode démo » est affiché.

### Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement. |
| `npm run build && npm start` | Build et serveur de production. |
| `npm run lint` | ESLint (règles Next.js, React, jsx-a11y, TypeScript). |
| `npm run typecheck` | `tsc --noEmit` en mode strict. |
| `npm run check:contrast` | Vérifie les contrastes des jetons de couleur, clair et sombre (≥ 4.5:1 texte, ≥ 3:1 composants). |
| `npm run test:e2e` | Playwright + axe-core : 31 tests en mode démo, plus 4 tests « mode Supabase » si `.env.local` contient les clés (axe sur chaque page dans les deux thèmes, clavier, 320 px, zoom 200 %, mouvement réduit). Construit puis lance l'app en mode démo. |
| `npm test` | `check:contrast` puis `test:e2e`. |

Avant le premier `test:e2e`, il faut installer le navigateur : `npx playwright install chromium`.

**Tester le mode Supabase en local** (Docker requis) :

```bash
npm run supabase:local   # supabase start + db reset (migrations et seed de backend/), écrit .env.local
npm run test:e2e         # + 4 tests du projet « supabase » : direct, temps réel entre deux onglets, gestion des équipes
npm run supabase:stop
```

Le script travaille dans `frontend/.supabase-local/` (ignoré par git), qui pointe vers les migrations et le seed de `backend/` sans rien y écrire. Sans variables Supabase, les 4 tests du projet « supabase » sont ignorés.

### Déploiement sur Vercel

1. Importer le dépôt dans Vercel.
2. **Root Directory : `frontend`**. Le framework Next.js est détecté, avec les commandes par défaut.
3. Renseigner les variables d'environnement ci-dessus. `SUPABASE_SERVICE_ROLE_KEY` et `ADMIN_PASSWORD` ne doivent **pas** être préfixées par `NEXT_PUBLIC_`.
4. Déployer. Sans variables Supabase, le déploiement fonctionne en mode démo, ce qui est pratique pour un aperçu.

Le mode démo garde ses données en mémoire, propres à chaque instance serverless : elles repartent du seed à chaque démarrage à froid. Pour une démonstration durable, branchez Supabase.

### Documentation

- [`frontend/DESIGN.md`](frontend/DESIGN.md) : décisions de conception et leurs justifications.
- [`frontend/BACKEND_REQUESTS.md`](frontend/BACKEND_REQUESTS.md) : changements demandés à la base (SQL proposé) et contournements en place.
- [`frontend/RAPPORT.md`](frontend/RAPPORT.md) : rapport de livraison.
