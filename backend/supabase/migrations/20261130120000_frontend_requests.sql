-- =============================================================================
--  Demandes du frontend (frontend/BACKEND_REQUESTS.md, n° 1 à 3).
--  Nouvelle migration : la migration initiale n'est pas modifiée.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Suppression atomique d'une équipe SANS historique.
--    Une équipe qui a des points ou des badges ne peut pas être supprimée : le
--    journal est append-only (elle se retire du classement en passant inactive).
--    Réservée à service_role, comme toutes les fonctions d'écriture.
-- -----------------------------------------------------------------------------
create function public.delete_team(p_team_id uuid)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_team public.teams%rowtype;
begin
  -- verrou de l'équipe : une écriture concurrente de points attend ou échoue proprement
  select * into v_team from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'Équipe introuvable : %', p_team_id using errcode = 'PD007';
  end if;
  if exists (select 1 from public.score_events where team_id = p_team_id)
     or exists (select 1 from public.team_badges where team_id = p_team_id) then
    raise exception 'L''équipe « % » a un historique de points ou de badges : passez-la en inactive au lieu de la supprimer.', v_team.name
      using errcode = 'PD006';
  end if;

  delete from public.team_challenge_progress where team_id = p_team_id;
  delete from public.members where team_id = p_team_id;
  delete from public.team_scores where team_id = p_team_id;
  delete from public.teams where id = p_team_id;

  return jsonb_build_object('deleted', true, 'team_id', p_team_id, 'name', v_team.name);
end $$;

revoke all on function public.delete_team(uuid) from public, anon, authenticated;
grant execute on function public.delete_team(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 2. Avatar facultatif : l'interface affiche des initiales.
--    WCAG 1.1.1 reste garanti par la base : une image exige toujours son texte
--    alternatif (les CHECK existants sur le format et la longueur restent en place).
-- -----------------------------------------------------------------------------
alter table public.teams alter column avatar_url drop not null;
alter table public.teams alter column avatar_alt drop not null;
alter table public.teams add constraint teams_avatar_alt_if_url_chk
  check (avatar_url is null or avatar_alt is not null);
comment on column public.teams.avatar_url is 'Image d''avatar facultative (sinon : initiales). Si présente, avatar_alt est obligatoire.';

-- -----------------------------------------------------------------------------
-- 3. Classement à une date passée (variations de rang ▲▼ côté frontend).
--    Même tri et mêmes règles que la vue leaderboard, calculé à l'instant p_at :
--    totaux et dernier événement <= p_at, défis terminés à cette date.
--    last_points_at permet au frontend de ne renuméroter que les équipes qui
--    avaient déjà des points (comme il le fait pour l'affichage).
--    security invoker : n'expose rien que anon ne puisse déjà lire.
-- -----------------------------------------------------------------------------
create function public.leaderboard_at(p_competition_id uuid, p_at timestamptz)
returns jsonb
language sql stable security invoker set search_path = public, pg_temp as $$
  with totals as (
    select t.id as team_id,
           t.status,
           coalesce(e.total, 0)::integer as total_points,
           e.last_at as last_points_at,
           coalesce(p.completed, 0)::integer as completed
      from public.teams t
      left join (select se.team_id, sum(se.points) as total, max(se.created_at) as last_at
                   from public.score_events se
                  where se.competition_id = p_competition_id and se.created_at <= p_at
                  group by se.team_id) e on e.team_id = t.id
      left join (select tcp.team_id, count(*) as completed
                   from public.team_challenge_progress tcp
                  where tcp.competition_id = p_competition_id
                    and tcp.status = 'completed' and tcp.completed_at <= p_at
                  group by tcp.team_id) p on p.team_id = t.id
     where t.competition_id = p_competition_id
  ),
  ranked as (
    select totals.*,
           case when totals.status = 'active' then
             rank() over (partition by (totals.status = 'active')
                          order by totals.total_points desc, totals.completed desc, totals.last_points_at asc nulls last)
           end::integer as rank
      from totals
  )
  -- jsonb (tableau d'objets) plutôt que RETURNS TABLE : le générateur de types du
  -- dépôt (scripts/gen-types.ts) ne gère pas les fonctions ensemblistes à colonnes.
  select coalesce(jsonb_agg(jsonb_build_object(
           'team_id', team_id, 'total_points', total_points,
           'last_points_at', last_points_at, 'rank', rank) order by rank nulls last), '[]'::jsonb)
    from ranked;
$$;

comment on function public.leaderboard_at(uuid, timestamptz) is
  'Classement (règles de la vue leaderboard) reconstitué à la date p_at, pour les variations de rang.';
revoke all on function public.leaderboard_at(uuid, timestamptz) from public;
grant execute on function public.leaderboard_at(uuid, timestamptz) to anon, authenticated, service_role;
