# Demandes au backend

Le frontend ne modifie jamais `backend/`. Chaque besoin côté base est listé ici avec le
SQL proposé, la raison et le contournement en place côté frontend en attendant.

## 1. Fonction `delete_team` atomique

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

## 2. Avatar facultatif sur `teams`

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

## 3. Classement à une date passée (variations ▲▼ et « Remontada »)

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

## 4. Remarque hors SQL : workflow CI introuvable

`backend/.github/workflows/db-check.yml` n'est pas exécuté par GitHub, qui ne lit que `.github/` à la racine du dépôt. Il faut le déplacer à la racine, avec `working-directory: backend`. Le badge du `backend/README.md` resterait sinon figé.
