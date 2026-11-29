# Rapport de livraison — frontend du Podium de concours

Branche `frontend`, non poussée. Application dans `frontend/`. `backend/` n'a pas été modifié.

## Ce qui est fait, page par page

### Fondations
- Application Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4.
- Couche de données abstraite `reader` / `writer` avec deux sources :
  - **Supabase** : lecture avec la clé anon, Realtime sur `team_scores`, écritures via les fonctions métier avec `service_role`, côté serveur uniquement ;
  - **démo** : magasin en mémoire qui reproduit les règles de la base, scénario repris de `seed.sql`, simulation de jurys. Bandeau « Mode démo ».
- Identité visuelle « tableau des départs de nuit » : panneau bleu nuit, chiffres à palettes, marches or, argent et bronze.
- Thème clair et sombre (suit le système, bouton `aria-pressed`, pas de flash au chargement).
- Contrastes vérifiés par un script : 72 paires conformes.

### `/` — Classement en direct
- Podium du top 3 : les marches montent dans l'ordre 2, 1, 3. L'ordre du DOM suit le rang, le placement est fait en CSS.
- Tableau complet :
  - rang de la base, avec une pastille de médaille pour le top 3 ;
  - équipe, avec un lien vers sa fiche ;
  - points en palettes ;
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
  - `frontend/` est la seule app, `backend/` est intouché.
  - Deux sources de données, dont un mode démo fidèle à la base.
  - Le classement est un instantané calculé côté serveur, servi par `/api/live/[id]` et relu sur notification Realtime.
- **Rang.**
  - C'est toujours celui de la vue `leaderboard`, sans « ex æquo » (option B).
  - Les équipes sans points ou non actives sont mises à part. Sinon, au démarrage, `RANK()` mettrait tout le monde 1er.
- **Évolution ▲▼.** Comparaison avec le classement d'il y a 1 h, recalculé depuis le journal avec le même tri que la vue. Elle ne se remet pas à zéro au rechargement.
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
  - Panneau à palettes comme seul élément spectaculaire.
  - Atkinson Hyperlegible pour la lisibilité, Barlow Condensed pour les chiffres.
  - Le fil passe sous le tableau pour lui laisser toute la largeur.

## Résultats

| Vérification | Résultat |
|---|---|
| `npm run lint` | ✅ 0 erreur, 0 avertissement |
| `npm run typecheck` (`tsc --noEmit`, strict + `noUncheckedIndexedAccess`) | ✅ 0 erreur |
| `npm run build` | ✅ réussi. Un avertissement de Next : pas de métriques de police de secours pour Atkinson Hyperlegible Next, donc risque d'un léger décalage au chargement de la police. |
| `npm run check:contrast` | ✅ 72/72 paires conformes (36 en clair, 36 en sombre) |
| `npm run test:e2e` (Playwright 1.65 + axe-core 4.14, Chromium) | ✅ **31/31 tests passent** |

Détail des 31 tests Playwright :
- 18 tests axe, **0 violation** sur `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` et `wcag22aa`. Ils couvrent 9 états de page (classement, fiche équipe, connexion, déclaration, 404, gestion connectée, formulaire en erreur, modification d'équipe…) × 2 thèmes.
- 1 test de structure : `lang`, titre, un seul `h1`, zones de page.
- 7 tests clavier :
  - lien d'évitement et focus visible ;
  - pause du direct ;
  - bascule de thème ;
  - classement vers fiche équipe ;
  - focus sur la première erreur ;
  - succès focalisé ;
  - dialogue fermé par Échap qui rend le focus.
- 5 tests d'affichage : 4 pages à 320 px sans défilement horizontal, zoom 200 %, mouvement réduit, cibles ≥ 24 px.

### Tests agent-browser (Chrome 158)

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

- **Mode Supabase non testé de bout en bout.** Aucune clé ni pile Supabase n'est disponible ici. Le code est typé avec les types générés du backend et suit les mêmes requêtes que la page existante du backend, mais Realtime, les écritures `service_role` et la suppression doivent être essayés sur un vrai projet.
- **Lecteurs d'écran.** Aucun test avec NVDA, JAWS ou VoiceOver, seulement l'arbre d'accessibilité et axe. La déclaration le dit.
- **Pas encore dans `/admin`** : attribution et retrait de badges, corrections de score de défi, gel de la compétition, gestion des membres. Les fonctions métier existent côté base.
- **Authentification.** Un mot de passe partagé, pas de comptes par jury. Le freinage des essais est en mémoire, propre à chaque instance.
- **Mode démo sur Vercel.** Les données vivent dans la mémoire de l'instance et repartent du seed à chaque démarrage à froid.
- **Évolution ▲▼.** Elle oblige à télécharger tout le journal de la compétition : voir la demande n° 3.
- **Cas limite des rangs.** Les équipes actives sans aucun événement sont mises à part, mais la base les classe quand même. Si une équipe passe sous zéro (pénalités seulement), la base la classe derrière ces équipes à 0 : le tableau saute alors des numéros (par exemple 1 à 6, puis 9).
- **Police.** Avertissement de build sur la police de secours (voir plus haut).

## Contenu de BACKEND_REQUESTS.md


Le frontend ne modifie jamais `backend/`. Chaque besoin côté base est listé ici avec le
SQL proposé, la raison et le contournement en place côté frontend en attendant.

### 1. Fonction `delete_team` atomique

**Raison.** Pour supprimer une équipe sans historique, le frontend enchaîne 4 `DELETE` avec la clé `service_role` : progression, membres, `team_scores`, puis équipe. supabase-js n'offre pas de transaction : une coupure entre deux requêtes laisserait une équipe sans membres.

**Contournement actuel.**
- `supabaseWriter.deleteTeam` (`src/lib/data/supabase-source.ts`) vérifie d'abord l'absence d'historique, puis supprime dans un ordre où chaque étape laisse une base cohérente.
- Une équipe qui a un historique n'est jamais supprimée : l'interface propose de la passer en « Inactive ».

```sql
create function public.delete_team(p_team_id uuid)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  v_comp uuid;
begin
  select competition_id into v_comp from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'Équipe introuvable : %', p_team_id using errcode = 'PD007';
  end if;
  if exists (select 1 from public.score_events where team_id = p_team_id)
     or exists (select 1 from public.team_badges where team_id = p_team_id) then
    raise exception 'Équipe avec historique : passez-la en inactive.' using errcode = 'PD006';
  end if;
  delete from public.team_challenge_progress where team_id = p_team_id;
  delete from public.members where team_id = p_team_id;
  delete from public.team_scores where team_id = p_team_id;
  delete from public.teams where id = p_team_id;
end $$;
revoke all on function public.delete_team(uuid) from public, anon, authenticated;
grant execute on function public.delete_team(uuid) to service_role;
```

### 2. Avatar facultatif sur `teams`

**Raison.**
- L'interface affiche des avatars en initiales (décision de l'équipe).
- Le schéma impose pourtant `avatar_url` (`CHECK ^(https://|/)`) et `avatar_alt` (3 à 250 caractères).

**Contournement actuel.** À la création, le frontend envoie `avatar_url = '/avatars/<slug>.svg'` (fichier inexistant, jamais affiché) et `avatar_alt = 'Initiales de l'équipe <nom>'`.

```sql
alter table public.teams alter column avatar_url drop not null;
alter table public.teams alter column avatar_alt drop not null;
-- WCAG 1.1.1 reste garanti : une image exige toujours son texte alternatif.
alter table public.teams add constraint teams_avatar_alt_if_url_chk
  check (avatar_url is null or avatar_alt is not null);
```

### 3. Classement à une date passée (variations ▲▼ et « Remontada »)

**Raison.** Pour afficher l'évolution sur une heure, le frontend télécharge tout `score_events` de la compétition et rejoue le classement. Au-delà de quelques milliers d'événements, mieux vaut que la base calcule elle-même.

**Contournement actuel.** Rejeu en TypeScript (`src/lib/domain/ranking.ts`, `rankAt`), qui reproduit exactement le tri de la vue `leaderboard`.

```sql
create function public.leaderboard_at(p_competition_id uuid, p_at timestamptz)
returns table (team_id uuid, rank integer)
language sql stable security invoker set search_path = public, pg_temp as $$
  with totals as (
    select t.id as team_id, t.status,
           coalesce(sum(e.points) filter (where e.created_at <= p_at), 0)::integer as total_points,
           max(e.created_at) filter (where e.created_at <= p_at) as last_points_at,
           (select count(*) from public.team_challenge_progress p
             where p.team_id = t.id and p.status = 'completed' and p.completed_at <= p_at)::integer as completed
      from public.teams t
      left join public.score_events e on e.team_id = t.id
     where t.competition_id = p_competition_id
     group by t.id, t.status
  )
  select team_id,
         case when status = 'active' then
           rank() over (partition by (status = 'active')
                        order by total_points desc, completed desc, last_points_at asc nulls last)
         end::integer
    from totals;
$$;
grant execute on function public.leaderboard_at(uuid, timestamptz) to anon, authenticated;
```

### 4. Remarque hors SQL : workflow CI introuvable

`backend/.github/workflows/db-check.yml` n'est pas exécuté par GitHub, qui ne lit que `.github/` à la racine du dépôt. Il faut le déplacer à la racine, avec `working-directory: backend`. Le badge du `backend/README.md` resterait sinon figé.

## Commits (`git log --oneline`)

```
99f8827 docs: section Frontend du README et règles finales du skill podium-frontend
6939e6c test(frontend): tests Playwright + axe et corrections d'accessibilité
19ee384 feat(frontend): exploits calculés et célébration du podium
2cf1aec feat(frontend): déclaration d'accessibilité et pause du direct
50e0962 feat(frontend): gestion des équipes protégée par mot de passe
1d2dab1 feat(frontend): page de détail d'une équipe
364ce8e feat(frontend): page de classement en direct
cbe0a86 feat(frontend): architecture, sources de données Supabase et démo
```

Plus le commit de ce rapport (`docs(frontend): rapport de livraison`).
