-- =============================================================================
--  Podium de concours — schéma initial
--  Cible : PostgreSQL 16 (Supabase). Rejouable sur une base vierge uniquement.
--
--  Principes :
--    * score_events est le journal append-only, SEULE source de vérité des points.
--    * team_scores est un cache (1 ligne par équipe) maintenu par trigger ; c'est
--      la seule table publiée en temps réel. Le rang n'est jamais stocké : il est
--      calculé par la vue leaderboard avec RANK().
--    * Toutes les écritures passent par des fonctions métier, exécutables
--      uniquement par service_role, avec une clé d'idempotence obligatoire.
--
--  Codes d'erreur métier (SQLSTATE) :
--    PD001 journal append-only        PD005 clé d'idempotence réutilisée
--    PD002 compétition gelée          PD006 donnée invalide / hors bornes
--    PD003 équipe non active          PD007 ressource introuvable
--    PD004 défi fermé
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Types énumérés
-- -----------------------------------------------------------------------------
create type public.team_status as enum ('active', 'inactive', 'disqualified');
create type public.progress_status as enum ('not_started', 'in_progress', 'completed');
create type public.score_kind as enum ('challenge', 'badge', 'bonus', 'penalty', 'correction');

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------

-- Compétitions : le gel bloque toute écriture de points.
create table public.competitions (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) between 1 and 120),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  is_frozen   boolean not null default false,
  frozen_at   timestamptz,
  created_at  timestamptz not null default now(),
  constraint competitions_dates_chk check (ends_at > starts_at),
  -- frozen_at est renseigné si et seulement si la compétition est gelée
  constraint competitions_frozen_chk check (is_frozen = (frozen_at is not null))
);
comment on table public.competitions is 'Compétitions ; is_frozen = true refuse tout ajout de points.';

-- Équipes : nom unique par compétition, insensible à la casse (index plus bas).
create table public.teams (
  id              uuid primary key default gen_random_uuid(),
  competition_id  uuid not null references public.competitions (id),
  name            text not null check (length(btrim(name)) between 1 and 80),
  slug            text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- URL absolue https ou chemin relatif servi par l'application
  avatar_url      text not null check (avatar_url ~ '^(https://|/)'),
  -- WCAG 1.1.1 : texte alternatif obligatoire et non trivial
  avatar_alt      text not null check (length(btrim(avatar_alt)) between 3 and 250),
  color           text not null default '#1F6FEB' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  status          public.team_status not null default 'active',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint teams_competition_slug_key unique (competition_id, slug),
  -- cible des clés étrangères composites (garantit « même compétition »)
  constraint teams_id_competition_key unique (id, competition_id)
);
create unique index teams_competition_name_ci_key on public.teams (competition_id, lower(name));
comment on column public.teams.avatar_alt is 'Texte alternatif de l''avatar (WCAG 1.1.1), obligatoire.';

-- Membres : un seul capitaine par équipe, email optionnel unique par équipe.
create table public.members (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references public.teams (id),
  display_name  text not null check (length(btrim(display_name)) between 1 and 80),
  email         text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  is_captain    boolean not null default false,
  joined_at     timestamptz not null default now()
);
-- Unicité de l'email par équipe, insensible à la casse ; les NULL ne se gênent pas.
create unique index members_team_email_ci_key on public.members (team_id, lower(email));
-- Un seul capitaine par équipe (index unique partiel).
create unique index members_one_captain_per_team_key on public.members (team_id) where is_captain;
comment on column public.members.email is 'Donnée personnelle : jamais exposée aux rôles anon/authenticated.';

-- Défis / étapes.
create table public.challenges (
  id              uuid primary key default gen_random_uuid(),
  competition_id  uuid not null references public.competitions (id),
  position        smallint not null check (position > 0),
  title           text not null check (length(btrim(title)) between 1 and 120),
  description     text,
  max_points      integer not null check (max_points between 1 and 100000),
  opens_at        timestamptz not null,
  closes_at       timestamptz not null,
  constraint challenges_window_chk check (closes_at > opens_at),
  -- différable pour pouvoir permuter deux positions dans une transaction
  constraint challenges_competition_position_key unique (competition_id, position) deferrable initially immediate,
  constraint challenges_id_competition_key unique (id, competition_id)
);

-- Badges (catalogue par compétition).
create table public.badges (
  id              uuid primary key default gen_random_uuid(),
  competition_id  uuid not null references public.competitions (id),
  code            text not null check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name            text not null check (length(btrim(name)) between 1 and 80),
  description     text,
  icon_url        text not null check (icon_url ~ '^(https://|/)'),
  icon_alt        text not null check (length(btrim(icon_alt)) between 3 and 250),
  bonus_points    integer not null default 0 check (bonus_points between 0 and 100000),
  constraint badges_competition_code_key unique (competition_id, code),
  constraint badges_id_competition_key unique (id, competition_id)
);

-- Clés d'idempotence : une requête rejouée renvoie la réponse d'origine, sans effet.
create table public.idempotency_keys (
  key             text primary key check (length(key) between 8 and 200),
  competition_id  uuid not null references public.competitions (id),
  operation       text not null,
  request_hash    text not null,          -- sha256(opération + paramètres)
  response        jsonb,                  -- renseignée en fin de transaction
  created_at      timestamptz not null default now()
);
create index idempotency_keys_competition_idx on public.idempotency_keys (competition_id);

-- Journal des points : APPEND-ONLY (voir triggers). Source de vérité unique.
create table public.score_events (
  id                 bigint generated always as identity primary key,
  competition_id     uuid not null references public.competitions (id),
  team_id            uuid not null,
  kind               public.score_kind not null,
  points             integer not null check (points <> 0 and abs(points) <= 100000),
  challenge_id       uuid,
  badge_id           uuid,
  reverses_event_id  bigint unique references public.score_events (id),  -- un événement n'est annulé qu'une fois
  reason             text,
  actor              text not null check (length(btrim(actor)) between 1 and 120),
  idempotency_key    text references public.idempotency_keys (key),
  created_at         timestamptz not null default clock_timestamp(),
  -- équipe, défi et badge appartiennent forcément à la même compétition
  constraint score_events_team_fk      foreign key (team_id, competition_id)      references public.teams (id, competition_id),
  constraint score_events_challenge_fk foreign key (challenge_id, competition_id) references public.challenges (id, competition_id),
  constraint score_events_badge_fk     foreign key (badge_id, competition_id)     references public.badges (id, competition_id),
  -- règles par nature d'événement : signe des points, cible, justification
  constraint score_events_kind_chk check (
       (kind = 'challenge'  and points > 0 and challenge_id is not null and badge_id is null and reverses_event_id is null)
    or (kind = 'badge'      and points > 0 and badge_id is not null and challenge_id is null and reverses_event_id is null)
    or (kind = 'bonus'      and points > 0 and challenge_id is null and badge_id is null and reverses_event_id is null
                            and length(btrim(coalesce(reason, ''))) >= 3)
    or (kind = 'penalty'    and points < 0 and challenge_id is null and badge_id is null and reverses_event_id is null
                            and length(btrim(coalesce(reason, ''))) >= 3)
    or (kind = 'correction' and length(btrim(coalesce(reason, ''))) >= 3)
  )
);
comment on table public.score_events is 'Historique append-only des points. UPDATE/DELETE/TRUNCATE interdits ; corriger par un événement inverse.';
create index score_events_team_idx         on public.score_events (team_id, competition_id, id);
create index score_events_feed_idx         on public.score_events (competition_id, created_at desc, id desc);
create index score_events_challenge_idx    on public.score_events (challenge_id, competition_id) where challenge_id is not null;
create index score_events_badge_idx        on public.score_events (badge_id, competition_id) where badge_id is not null;
create index score_events_idempotency_idx  on public.score_events (idempotency_key) where idempotency_key is not null;

-- Progression par équipe et par défi.
create table public.team_challenge_progress (
  team_id         uuid not null,
  challenge_id    uuid not null,
  competition_id  uuid not null,
  status          public.progress_status not null default 'not_started',
  percent         smallint not null default 0 check (percent between 0 and 100),
  best_score      integer not null default 0 check (best_score >= 0),  -- borne haute : trigger (max_points)
  attempts        integer not null default 0 check (attempts >= 0),
  completed_at    timestamptz,
  updated_at      timestamptz not null default now(),
  updated_by      text,
  primary key (team_id, challenge_id),
  constraint progress_team_fk      foreign key (team_id, competition_id)      references public.teams (id, competition_id),
  constraint progress_challenge_fk foreign key (challenge_id, competition_id) references public.challenges (id, competition_id),
  constraint progress_completed_chk check ((status = 'completed') = (completed_at is not null)),
  constraint progress_completed_percent_chk check (status <> 'completed' or percent = 100),
  constraint progress_not_started_chk check (status <> 'not_started' or (percent = 0 and best_score = 0))
);
create index progress_challenge_idx on public.team_challenge_progress (challenge_id, competition_id);
create index progress_team_idx      on public.team_challenge_progress (team_id, competition_id);

-- Badges obtenus : un retrait est un marquage (jamais un DELETE) + une correction de points.
create table public.team_badges (
  id               uuid primary key default gen_random_uuid(),
  team_id          uuid not null,
  badge_id         uuid not null,
  competition_id   uuid not null,
  award_event_id   bigint unique references public.score_events (id),   -- NULL si badge sans bonus
  revoke_event_id  bigint unique references public.score_events (id),
  awarded_at       timestamptz not null default clock_timestamp(),
  awarded_by       text not null check (length(btrim(awarded_by)) between 1 and 120),
  revoked_at       timestamptz,
  revoked_by       text,
  revoke_reason    text,
  constraint team_badges_team_fk  foreign key (team_id, competition_id)  references public.teams (id, competition_id),
  constraint team_badges_badge_fk foreign key (badge_id, competition_id) references public.badges (id, competition_id),
  constraint team_badges_revoke_chk check (
       (revoked_at is null and revoked_by is null and revoke_reason is null and revoke_event_id is null)
    or (revoked_at is not null and length(btrim(coalesce(revoked_by, ''))) >= 1
        and length(btrim(coalesce(revoke_reason, ''))) >= 3)
  )
);
-- Un badge n'est actif qu'une fois par équipe (il peut être réattribué après retrait).
create unique index team_badges_active_key on public.team_badges (team_id, badge_id) where revoked_at is null;
create index team_badges_team_idx  on public.team_badges (team_id, competition_id);
create index team_badges_badge_idx on public.team_badges (badge_id, competition_id);

-- Cache des totaux : 1 ligne par équipe, seule table écoutée en temps réel.
-- Dénormalisation justifiée : le classement est relu à chaque notification ;
-- sommer tout le journal à chaque fois coûterait O(nb événements).
create table public.team_scores (
  team_id               uuid primary key,
  competition_id        uuid not null,
  total_points          integer not null default 0,
  completed_challenges  integer not null default 0 check (completed_challenges >= 0),
  last_points_at        timestamptz,   -- départage : a atteint son total le plus tôt
  last_event_id         bigint,        -- pointeur informatif (pas de FK : mis à jour à chaque événement)
  updated_at            timestamptz not null default now(),
  constraint team_scores_team_fk foreign key (team_id, competition_id) references public.teams (id, competition_id)
);
comment on table public.team_scores is 'Cache maintenu par triggers à partir de score_events. Contrôle : vue score_cache_drift ; réparation : rebuild_team_scores().';
-- Index aligné exactement sur le tri du classement.
create index team_scores_leaderboard_idx
  on public.team_scores (competition_id, total_points desc, completed_challenges desc, last_points_at asc nulls last);

-- -----------------------------------------------------------------------------
-- 3. Triggers d'intégrité
-- -----------------------------------------------------------------------------

-- 3.1 Journal append-only : même un superutilisateur ne peut ni modifier ni supprimer.
create function public.tg_score_events_append_only()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'score_events est append-only : % interdit. Corrigez par un événement inverse (kind = correction).', tg_op
    using errcode = 'PD001';
end $$;

create trigger score_events_no_update_delete
  before update or delete on public.score_events
  for each row execute function public.tg_score_events_append_only();
create trigger score_events_no_truncate
  before truncate on public.score_events
  for each statement execute function public.tg_score_events_append_only();

-- 3.2 Garde-fous à l'insertion d'un événement (défense en profondeur, en plus des fonctions).
create function public.tg_score_events_guard()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  v_frozen  boolean;
  v_status  public.team_status;
  v_orig    public.score_events%rowtype;
begin
  select is_frozen into v_frozen from public.competitions where id = new.competition_id;
  if v_frozen then
    raise exception 'Compétition gelée : aucun point ne peut être ajouté.' using errcode = 'PD002';
  end if;

  -- Seules les corrections sont permises sur une équipe inactive ou disqualifiée.
  select status into v_status from public.teams where id = new.team_id;
  if new.kind <> 'correction' and v_status <> 'active' then
    raise exception 'Équipe non active (%) : points refusés.', v_status using errcode = 'PD003';
  end if;

  -- Un événement inverse annule exactement l'original, pour la même équipe.
  if new.reverses_event_id is not null then
    select * into v_orig from public.score_events where id = new.reverses_event_id;
    if v_orig.team_id <> new.team_id or new.points <> -v_orig.points then
      raise exception 'Événement inverse invalide : il doit annuler exactement l''événement % de la même équipe.', v_orig.id
        using errcode = 'PD006';
    end if;
  end if;
  return new;
end $$;

create trigger score_events_guard
  before insert on public.score_events
  for each row execute function public.tg_score_events_guard();

-- 3.3 Maintien du cache : mise à jour atomique (total = total + delta), jamais lire-puis-écrire.
create function public.tg_score_events_apply()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  update public.team_scores
     set total_points   = total_points + new.points,
         last_points_at = new.created_at,
         last_event_id  = new.id,
         updated_at     = now()
   where team_id = new.team_id;
  if not found then
    raise exception 'Cache team_scores absent pour l''équipe %', new.team_id using errcode = 'PD007';
  end if;
  return null;
end $$;

create trigger score_events_apply
  after insert on public.score_events
  for each row execute function public.tg_score_events_apply();

-- 3.4 Création automatique de la ligne de cache pour chaque nouvelle équipe.
create function public.tg_teams_init_score()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  insert into public.team_scores (team_id, competition_id) values (new.id, new.competition_id);
  return null;
end $$;

create trigger teams_init_score
  after insert on public.teams
  for each row execute function public.tg_teams_init_score();

-- 3.5 Changement visible d'une équipe (nom, statut, avatar…) : on « touche » sa ligne de
--     cache pour que les clients temps réel n'aient qu'une seule table à écouter.
create function public.tg_teams_touch_score()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  update public.team_scores set updated_at = now() where team_id = new.id;
  return new;
end $$;

create trigger teams_touch_score
  before update of name, slug, avatar_url, avatar_alt, color, status on public.teams
  for each row execute function public.tg_teams_touch_score();

-- 3.6 Borne haute du meilleur score : dépend du défi, donc vérifiée par trigger.
create function public.tg_progress_check_bounds()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  v_max integer;
begin
  select max_points into v_max from public.challenges where id = new.challenge_id;
  if new.best_score > v_max then
    raise exception 'Score hors bornes : % (maximum %)', new.best_score, v_max using errcode = 'PD006';
  end if;
  return new;
end $$;

create trigger progress_check_bounds
  before insert or update of best_score, challenge_id on public.team_challenge_progress
  for each row execute function public.tg_progress_check_bounds();

-- 3.7 Compteur de défis terminés dans le cache (sert au départage).
create function public.tg_progress_count_completed()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  v_delta integer;
begin
  v_delta := (new.status = 'completed')::integer
           - (case when tg_op = 'UPDATE' and old.status = 'completed' then 1 else 0 end);
  if v_delta <> 0 then
    update public.team_scores
       set completed_challenges = completed_challenges + v_delta,
           updated_at = now()
     where team_id = new.team_id;
  end if;
  return null;
end $$;

create trigger progress_count_completed
  after insert or update of status on public.team_challenge_progress
  for each row execute function public.tg_progress_count_completed();

-- -----------------------------------------------------------------------------
-- 4. Fonctions internes (idempotence, verrous)
-- -----------------------------------------------------------------------------

-- 4.1 Ouvre une opération idempotente.
--     * Clé nouvelle  -> replayed = false, l'appelant exécute l'opération.
--     * Clé connue    -> replayed = true, réponse d'origine avec points_awarded = 0.
--     * Même clé, autres paramètres -> erreur PD005.
--     Deux appels simultanés avec la même clé : l'INSERT du second attend la fin
--     du premier (verrou d'unicité) puis tombe dans la branche « rejouée ».
create function public._idempotency_begin(
  p_key text, p_competition_id uuid, p_operation text, p_payload jsonb,
  out replayed boolean, out response jsonb
) language plpgsql set search_path = public, pg_temp as $$
declare
  v_hash text := encode(sha256(convert_to(p_operation || '|' || p_payload::text, 'UTF8')), 'hex');
  v_row  public.idempotency_keys%rowtype;
begin
  if p_key is null or length(p_key) not between 8 and 200 then
    raise exception 'Clé d''idempotence obligatoire (8 à 200 caractères).' using errcode = 'PD006';
  end if;

  insert into public.idempotency_keys (key, competition_id, operation, request_hash)
  values (p_key, p_competition_id, p_operation, v_hash)
  on conflict (key) do nothing;

  if found then
    replayed := false;
    response := null;
    return;
  end if;

  select * into v_row from public.idempotency_keys where key = p_key;
  if v_row.operation <> p_operation or v_row.request_hash <> v_hash then
    raise exception 'Clé d''idempotence « % » déjà utilisée pour une autre requête.', p_key using errcode = 'PD005';
  end if;

  replayed := true;
  response := coalesce(v_row.response, '{}'::jsonb)
           || jsonb_build_object('replayed', true,
                                 'points_awarded', 0,
                                 'original_points_awarded', coalesce(v_row.response -> 'points_awarded', '0'::jsonb));
end $$;

-- 4.2 Enregistre la réponse finale associée à la clé.
create function public._idempotency_finish(p_key text, p_response jsonb)
returns jsonb language sql set search_path = public, pg_temp as $$
  update public.idempotency_keys set response = p_response where key = p_key returning p_response;
$$;

-- 4.3 Pose les verrous dans un ordre fixe (compétition -> équipe -> cache) pour éviter
--     les interblocages, et vérifie gel / appartenance / statut.
--     * FOR SHARE sur la compétition : un gel concurrent attend la fin de l'écriture.
--     * FOR UPDATE sur team_scores : sérialise les écritures d'une même équipe.
create function public._lock_for_scoring(p_competition_id uuid, p_team_id uuid, p_allow_inactive boolean)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  v_frozen      boolean;
  v_team_comp   uuid;
  v_team_status public.team_status;
begin
  select is_frozen into v_frozen from public.competitions where id = p_competition_id for share;
  if not found then
    raise exception 'Compétition introuvable : %', p_competition_id using errcode = 'PD007';
  end if;
  if v_frozen then
    raise exception 'Compétition gelée : aucun point ne peut être ajouté.' using errcode = 'PD002';
  end if;

  select competition_id, status into v_team_comp, v_team_status
    from public.teams where id = p_team_id for share;
  if not found then
    raise exception 'Équipe introuvable : %', p_team_id using errcode = 'PD007';
  end if;
  if v_team_comp <> p_competition_id then
    raise exception 'L''équipe % n''appartient pas à la compétition %.', p_team_id, p_competition_id using errcode = 'PD006';
  end if;
  if not p_allow_inactive and v_team_status <> 'active' then
    raise exception 'Équipe non active (%) : opération refusée.', v_team_status using errcode = 'PD003';
  end if;

  perform 1 from public.team_scores where team_id = p_team_id for update;
end $$;

-- 4.4 Récupère (et crée si besoin) la ligne de progression, verrouillée.
create function public._lock_progress(p_team_id uuid, p_challenge_id uuid, p_competition_id uuid)
returns public.team_challenge_progress language plpgsql set search_path = public, pg_temp as $$
declare
  v_row public.team_challenge_progress%rowtype;
begin
  insert into public.team_challenge_progress (team_id, challenge_id, competition_id)
  values (p_team_id, p_challenge_id, p_competition_id)
  on conflict (team_id, challenge_id) do nothing;

  select * into v_row from public.team_challenge_progress
   where team_id = p_team_id and challenge_id = p_challenge_id
   for update;
  return v_row;
end $$;

-- -----------------------------------------------------------------------------
-- 5. Fonctions métier (API d'écriture, réservées à service_role)
-- -----------------------------------------------------------------------------

-- 5.1 Soumettre un score sur un défi.
--     Seule l'amélioration du meilleur score rapporte des points :
--     points = max(0, score - meilleur_score). La tentative est toujours comptée.
create function public.submit_challenge_score(
  p_idempotency_key text,
  p_team_id         uuid,
  p_challenge_id    uuid,
  p_score           integer,
  p_actor           text,
  p_percent         smallint default null
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_ch       public.challenges%rowtype;
  v_idem     record;
  v_prog     public.team_challenge_progress%rowtype;
  v_best     integer;
  v_delta    integer;
  v_percent  smallint;
  v_event_id bigint;
  v_resp     jsonb;
begin
  select * into v_ch from public.challenges where id = p_challenge_id;
  if not found then
    raise exception 'Défi introuvable : %', p_challenge_id using errcode = 'PD007';
  end if;
  if p_score is null or p_score < 0 or p_score > v_ch.max_points then
    raise exception 'Score hors bornes : % (attendu entre 0 et %).', p_score, v_ch.max_points using errcode = 'PD006';
  end if;
  if p_percent is not null and p_percent not between 0 and 100 then
    raise exception 'Pourcentage hors bornes : %', p_percent using errcode = 'PD006';
  end if;

  select * into v_idem from public._idempotency_begin(
    p_idempotency_key, v_ch.competition_id, 'submit_challenge_score',
    jsonb_build_object('team', p_team_id, 'challenge', p_challenge_id, 'score', p_score, 'actor', p_actor, 'percent', p_percent));
  if v_idem.replayed then
    return v_idem.response;
  end if;

  perform public._lock_for_scoring(v_ch.competition_id, p_team_id, false);

  if now() < v_ch.opens_at or now() > v_ch.closes_at then
    raise exception 'Défi « % » fermé (ouverture % – fermeture %).', v_ch.title, v_ch.opens_at, v_ch.closes_at
      using errcode = 'PD004';
  end if;

  v_prog    := public._lock_progress(p_team_id, p_challenge_id, v_ch.competition_id);
  v_best    := greatest(v_prog.best_score, p_score);
  v_delta   := v_best - v_prog.best_score;
  v_percent := greatest(v_prog.percent, coalesce(p_percent, (100 * v_best / v_ch.max_points)::smallint));

  update public.team_challenge_progress
     set attempts     = attempts + 1,
         best_score   = v_best,
         percent      = v_percent,
         status       = case when v_percent = 100 then 'completed'::public.progress_status else 'in_progress' end,
         completed_at = case when v_percent = 100 then coalesce(completed_at, clock_timestamp()) end,
         updated_at   = now(),
         updated_by   = p_actor
   where team_id = p_team_id and challenge_id = p_challenge_id;

  if v_delta > 0 then
    insert into public.score_events (competition_id, team_id, kind, points, challenge_id, actor, idempotency_key)
    values (v_ch.competition_id, p_team_id, 'challenge', v_delta, p_challenge_id, p_actor, p_idempotency_key)
    returning id into v_event_id;
  end if;

  v_resp := jsonb_build_object(
    'replayed', false,
    'points_awarded', v_delta,
    'previous_best', v_prog.best_score,
    'best_score', v_best,
    'attempts', v_prog.attempts + 1,
    'percent', v_percent,
    'event_id', v_event_id);
  return public._idempotency_finish(p_idempotency_key, v_resp);
end $$;

-- 5.2 Mettre à jour une progression (statut / pourcentage) sans toucher aux points.
create function public.update_progress(
  p_idempotency_key text,
  p_team_id         uuid,
  p_challenge_id    uuid,
  p_status          public.progress_status,
  p_percent         smallint,
  p_actor           text
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_ch      public.challenges%rowtype;
  v_idem    record;
  v_percent smallint;
  v_row     public.team_challenge_progress%rowtype;
begin
  select * into v_ch from public.challenges where id = p_challenge_id;
  if not found then
    raise exception 'Défi introuvable : %', p_challenge_id using errcode = 'PD007';
  end if;
  if p_status is null or p_percent is null or p_percent not between 0 and 100 then
    raise exception 'Statut et pourcentage (0 à 100) obligatoires.' using errcode = 'PD006';
  end if;
  -- normalisation : terminé = 100 %, non commencé = 0 %
  v_percent := case p_status when 'completed' then 100 when 'not_started' then 0 else p_percent end;

  select * into v_idem from public._idempotency_begin(
    p_idempotency_key, v_ch.competition_id, 'update_progress',
    jsonb_build_object('team', p_team_id, 'challenge', p_challenge_id, 'status', p_status, 'percent', p_percent, 'actor', p_actor));
  if v_idem.replayed then
    return v_idem.response;
  end if;

  perform public._lock_for_scoring(v_ch.competition_id, p_team_id, false);
  perform public._lock_progress(p_team_id, p_challenge_id, v_ch.competition_id);

  update public.team_challenge_progress
     set status       = p_status,
         percent      = v_percent,
         completed_at = case when p_status = 'completed' then coalesce(completed_at, clock_timestamp()) end,
         updated_at   = now(),
         updated_by   = p_actor
   where team_id = p_team_id and challenge_id = p_challenge_id
  returning * into v_row;

  return public._idempotency_finish(p_idempotency_key, jsonb_build_object(
    'replayed', false, 'points_awarded', 0,
    'status', v_row.status, 'percent', v_row.percent, 'best_score', v_row.best_score, 'attempts', v_row.attempts));
end $$;

-- 5.3 Bonus, pénalité ou correction manuelle.
--     * bonus      : points > 0, justification obligatoire
--     * penalty    : points < 0, justification obligatoire
--     * correction : points <> 0 ; avec p_reverses_event_id, annule exactement un
--                    bonus / une pénalité / une correction (points calculés si NULL).
--     Les points de défi se corrigent avec correct_challenge_score, ceux de badge
--     avec revoke_badge, pour que progression et badges restent cohérents.
create function public.add_score_adjustment(
  p_idempotency_key   text,
  p_team_id           uuid,
  p_kind              public.score_kind,
  p_reason            text,
  p_actor             text,
  p_points            integer default null,   -- facultatif uniquement pour une annulation
  p_reverses_event_id bigint default null
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_comp     uuid;
  v_idem     record;
  v_points   integer := p_points;
  v_orig     public.score_events%rowtype;
  v_event_id bigint;
begin
  select competition_id into v_comp from public.teams where id = p_team_id;
  if not found then
    raise exception 'Équipe introuvable : %', p_team_id using errcode = 'PD007';
  end if;
  if p_kind not in ('bonus', 'penalty', 'correction') then
    raise exception 'Nature « % » non autorisée ici (bonus, penalty ou correction).', p_kind using errcode = 'PD006';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Justification obligatoire (3 caractères minimum).' using errcode = 'PD006';
  end if;
  if p_reverses_event_id is not null then
    if p_kind <> 'correction' then
      raise exception 'Seule une correction peut annuler un événement.' using errcode = 'PD006';
    end if;
    select * into v_orig from public.score_events where id = p_reverses_event_id;
    if not found or v_orig.team_id <> p_team_id then
      raise exception 'Événement % introuvable pour cette équipe.', p_reverses_event_id using errcode = 'PD007';
    end if;
    if v_orig.kind not in ('bonus', 'penalty', 'correction') then
      raise exception 'Un événement « % » se corrige via correct_challenge_score ou revoke_badge.', v_orig.kind
        using errcode = 'PD006';
    end if;
    v_points := coalesce(p_points, -v_orig.points);
  end if;
  if v_points is null or v_points = 0
     or (p_kind = 'bonus' and v_points < 0)
     or (p_kind = 'penalty' and v_points > 0) then
    raise exception 'Points invalides pour « % » : % (bonus > 0, pénalité < 0, correction <> 0).', p_kind, v_points
      using errcode = 'PD006';
  end if;

  select * into v_idem from public._idempotency_begin(
    p_idempotency_key, v_comp, 'add_score_adjustment',
    jsonb_build_object('team', p_team_id, 'kind', p_kind, 'points', v_points, 'reason', p_reason,
                       'actor', p_actor, 'reverses', p_reverses_event_id));
  if v_idem.replayed then
    return v_idem.response;
  end if;

  perform public._lock_for_scoring(v_comp, p_team_id, p_kind = 'correction');

  if p_reverses_event_id is not null
     and exists (select 1 from public.score_events where reverses_event_id = p_reverses_event_id) then
    raise exception 'L''événement % a déjà été annulé.', p_reverses_event_id using errcode = 'PD006';
  end if;

  insert into public.score_events (competition_id, team_id, kind, points, reverses_event_id, reason, actor, idempotency_key)
  values (v_comp, p_team_id, p_kind, v_points, p_reverses_event_id, btrim(p_reason), p_actor, p_idempotency_key)
  returning id into v_event_id;

  return public._idempotency_finish(p_idempotency_key, jsonb_build_object(
    'replayed', false, 'points_awarded', v_points, 'event_id', v_event_id));
end $$;

-- 5.4 Corriger le meilleur score d'un défi (erreur de jury) : événement « correction »
--     du delta, rattaché au défi, et mise à jour de best_score.
create function public.correct_challenge_score(
  p_idempotency_key text,
  p_team_id         uuid,
  p_challenge_id    uuid,
  p_new_best_score  integer,
  p_reason          text,
  p_actor           text
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_ch       public.challenges%rowtype;
  v_idem     record;
  v_prog     public.team_challenge_progress%rowtype;
  v_delta    integer;
  v_event_id bigint;
begin
  select * into v_ch from public.challenges where id = p_challenge_id;
  if not found then
    raise exception 'Défi introuvable : %', p_challenge_id using errcode = 'PD007';
  end if;
  if p_new_best_score is null or p_new_best_score not between 0 and v_ch.max_points then
    raise exception 'Score hors bornes : % (attendu entre 0 et %).', p_new_best_score, v_ch.max_points using errcode = 'PD006';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Justification obligatoire (3 caractères minimum).' using errcode = 'PD006';
  end if;

  select * into v_idem from public._idempotency_begin(
    p_idempotency_key, v_ch.competition_id, 'correct_challenge_score',
    jsonb_build_object('team', p_team_id, 'challenge', p_challenge_id, 'score', p_new_best_score,
                       'reason', p_reason, 'actor', p_actor));
  if v_idem.replayed then
    return v_idem.response;
  end if;

  perform public._lock_for_scoring(v_ch.competition_id, p_team_id, true);
  v_prog  := public._lock_progress(p_team_id, p_challenge_id, v_ch.competition_id);
  v_delta := p_new_best_score - v_prog.best_score;

  if v_delta <> 0 then
    update public.team_challenge_progress
       set best_score = p_new_best_score,
           status     = case when p_new_best_score > 0 and status = 'not_started'
                             then 'in_progress'::public.progress_status else status end,
           updated_at = now(),
           updated_by = p_actor
     where team_id = p_team_id and challenge_id = p_challenge_id;

    insert into public.score_events (competition_id, team_id, kind, points, challenge_id, reason, actor, idempotency_key)
    values (v_ch.competition_id, p_team_id, 'correction', v_delta, p_challenge_id, btrim(p_reason), p_actor, p_idempotency_key)
    returning id into v_event_id;
  end if;

  return public._idempotency_finish(p_idempotency_key, jsonb_build_object(
    'replayed', false, 'points_awarded', v_delta, 'previous_best', v_prog.best_score,
    'best_score', p_new_best_score, 'event_id', v_event_id));
end $$;

-- 5.5 Attribuer un badge (et son bonus éventuel).
create function public.award_badge(
  p_idempotency_key text,
  p_team_id         uuid,
  p_badge_id        uuid,
  p_actor           text
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_badge    public.badges%rowtype;
  v_idem     record;
  v_event_id bigint;
  v_tb_id    uuid;
begin
  select * into v_badge from public.badges where id = p_badge_id;
  if not found then
    raise exception 'Badge introuvable : %', p_badge_id using errcode = 'PD007';
  end if;

  select * into v_idem from public._idempotency_begin(
    p_idempotency_key, v_badge.competition_id, 'award_badge',
    jsonb_build_object('team', p_team_id, 'badge', p_badge_id, 'actor', p_actor));
  if v_idem.replayed then
    return v_idem.response;
  end if;

  perform public._lock_for_scoring(v_badge.competition_id, p_team_id, false);

  if exists (select 1 from public.team_badges
              where team_id = p_team_id and badge_id = p_badge_id and revoked_at is null) then
    return public._idempotency_finish(p_idempotency_key, jsonb_build_object(
      'replayed', false, 'points_awarded', 0, 'already_awarded', true));
  end if;

  if v_badge.bonus_points > 0 then
    insert into public.score_events (competition_id, team_id, kind, points, badge_id, actor, idempotency_key)
    values (v_badge.competition_id, p_team_id, 'badge', v_badge.bonus_points, p_badge_id, p_actor, p_idempotency_key)
    returning id into v_event_id;
  end if;

  insert into public.team_badges (team_id, badge_id, competition_id, award_event_id, awarded_by)
  values (p_team_id, p_badge_id, v_badge.competition_id, v_event_id, p_actor)
  returning id into v_tb_id;

  return public._idempotency_finish(p_idempotency_key, jsonb_build_object(
    'replayed', false, 'points_awarded', coalesce(v_badge.bonus_points, 0),
    'team_badge_id', v_tb_id, 'event_id', v_event_id));
end $$;

-- 5.6 Retirer un badge : marquage + correction inverse du bonus.
create function public.revoke_badge(
  p_idempotency_key text,
  p_team_id         uuid,
  p_badge_id        uuid,
  p_reason          text,
  p_actor           text
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_badge    public.badges%rowtype;
  v_idem     record;
  v_tb       public.team_badges%rowtype;
  v_orig     public.score_events%rowtype;
  v_event_id bigint;
begin
  select * into v_badge from public.badges where id = p_badge_id;
  if not found then
    raise exception 'Badge introuvable : %', p_badge_id using errcode = 'PD007';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Justification obligatoire (3 caractères minimum).' using errcode = 'PD006';
  end if;

  select * into v_idem from public._idempotency_begin(
    p_idempotency_key, v_badge.competition_id, 'revoke_badge',
    jsonb_build_object('team', p_team_id, 'badge', p_badge_id, 'reason', p_reason, 'actor', p_actor));
  if v_idem.replayed then
    return v_idem.response;
  end if;

  perform public._lock_for_scoring(v_badge.competition_id, p_team_id, true);

  select * into v_tb from public.team_badges
   where team_id = p_team_id and badge_id = p_badge_id and revoked_at is null
   for update;
  if not found then
    raise exception 'Aucun badge actif « % » pour cette équipe.', v_badge.code using errcode = 'PD007';
  end if;

  if v_tb.award_event_id is not null then
    select * into v_orig from public.score_events where id = v_tb.award_event_id;
    insert into public.score_events (competition_id, team_id, kind, points, badge_id, reverses_event_id,
                                     reason, actor, idempotency_key)
    values (v_badge.competition_id, p_team_id, 'correction', -v_orig.points, p_badge_id, v_orig.id,
            'Retrait du badge « ' || v_badge.name || ' » : ' || btrim(p_reason), p_actor, p_idempotency_key)
    returning id into v_event_id;
  end if;

  update public.team_badges
     set revoked_at = clock_timestamp(), revoked_by = p_actor,
         revoke_reason = btrim(p_reason), revoke_event_id = v_event_id
   where id = v_tb.id;

  return public._idempotency_finish(p_idempotency_key, jsonb_build_object(
    'replayed', false, 'points_awarded', coalesce(-v_orig.points, 0), 'event_id', v_event_id));
end $$;

-- 5.7 Geler / dégeler une compétition. Le verrou de ligne (UPDATE) attend la fin
--     des écritures en cours, qui tiennent un FOR SHARE sur la compétition.
create function public.set_competition_frozen(p_competition_id uuid, p_frozen boolean)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_row public.competitions%rowtype;
begin
  update public.competitions
     set is_frozen = p_frozen,
         frozen_at = case when p_frozen then coalesce(frozen_at, now()) end
   where id = p_competition_id
  returning * into v_row;
  if not found then
    raise exception 'Compétition introuvable : %', p_competition_id using errcode = 'PD007';
  end if;
  return jsonb_build_object('competition_id', v_row.id, 'is_frozen', v_row.is_frozen, 'frozen_at', v_row.frozen_at);
end $$;

-- 5.8 Reconstruction du cache depuis le journal (source de vérité).
--     Retourne le nombre de lignes corrigées (0 attendu en fonctionnement normal).
create function public.rebuild_team_scores(p_competition_id uuid)
returns integer language plpgsql set search_path = public, pg_temp as $$
declare
  v_count integer;
begin
  -- équipes éventuellement dépourvues de ligne de cache
  insert into public.team_scores (team_id, competition_id)
  select id, competition_id from public.teams where competition_id = p_competition_id
  on conflict (team_id) do nothing;

  -- verrouille tout le cache de la compétition : les écritures concurrentes attendent
  perform 1 from public.team_scores where competition_id = p_competition_id for update;

  with truth as (
    select t.id as team_id,
           coalesce((select sum(e.points) from public.score_events e where e.team_id = t.id), 0)::integer as total,
           (select count(*) from public.team_challenge_progress p
             where p.team_id = t.id and p.status = 'completed')::integer as completed,
           last_e.id as last_id,
           last_e.created_at as last_at
      from public.teams t
      left join lateral (select e.id, e.created_at from public.score_events e
                          where e.team_id = t.id order by e.id desc limit 1) last_e on true
     where t.competition_id = p_competition_id
  )
  update public.team_scores ts
     set total_points = truth.total,
         completed_challenges = truth.completed,
         last_event_id = truth.last_id,
         last_points_at = truth.last_at,
         updated_at = now()
    from truth
   where ts.team_id = truth.team_id
     and (ts.total_points, ts.completed_challenges, ts.last_event_id)
         is distinct from (truth.total, truth.completed, truth.last_id);
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- -----------------------------------------------------------------------------
-- 6. Vues
-- -----------------------------------------------------------------------------

-- 6.1 Classement. Départage : total desc, défis terminés desc, puis l'équipe qui a
--     atteint son total le plus tôt. Seules les équipes actives sont classées ; les
--     autres apparaissent avec rank = NULL. Filtrer sur competition_id est efficace
--     (c'est la clé de partition de la fenêtre, le filtre est poussé sous RANK()).
create view public.leaderboard with (security_invoker = true) as
select ts.competition_id,
       t.id                    as team_id,
       t.name,
       t.slug,
       t.avatar_url,
       t.avatar_alt,
       t.color,
       t.status,
       ts.total_points,
       ts.completed_challenges,
       ts.last_points_at,
       ts.updated_at,
       (select count(*) from public.team_badges tb
         where tb.team_id = t.id and tb.revoked_at is null)::integer as badge_count,
       case when t.status = 'active' then
         rank() over (partition by ts.competition_id, (t.status = 'active')
                      order by ts.total_points desc, ts.completed_challenges desc, ts.last_points_at asc nulls last)
       end::integer            as rank
  from public.team_scores ts
  join public.teams t on t.id = ts.team_id and t.competition_id = ts.competition_id;

-- 6.2 Matrice de progression équipe × défi (toutes les cases, même sans progression).
create view public.progress_matrix with (security_invoker = true) as
select t.competition_id,
       t.id                                        as team_id,
       t.name                                      as team_name,
       t.slug                                      as team_slug,
       t.status                                    as team_status,
       c.id                                        as challenge_id,
       c.position                                  as challenge_position,
       c.title                                     as challenge_title,
       c.max_points,
       coalesce(p.status, 'not_started')           as status,
       coalesce(p.percent, 0::smallint)            as percent,
       coalesce(p.best_score, 0)                   as best_score,
       coalesce(p.attempts, 0)                     as attempts,
       p.completed_at,
       p.updated_at
  from public.teams t
  join public.challenges c on c.competition_id = t.competition_id
  left join public.team_challenge_progress p on p.team_id = t.id and p.challenge_id = c.id;

-- 6.3 Fil d'activité (sans donnée personnelle ni clé d'idempotence).
create view public.activity_feed with (security_invoker = true) as
select e.id,
       e.competition_id,
       e.created_at,
       e.kind,
       e.points,
       e.team_id,
       t.name   as team_name,
       t.slug   as team_slug,
       t.color  as team_color,
       e.challenge_id,
       c.title  as challenge_title,
       e.badge_id,
       b.name   as badge_name,
       e.reverses_event_id,
       e.reason,
       e.actor
  from public.score_events e
  join public.teams t on t.id = e.team_id
  left join public.challenges c on c.id = e.challenge_id
  left join public.badges b on b.id = e.badge_id;

-- 6.4 Membres publics : jamais d'email.
create view public.members_public with (security_invoker = true) as
select id, team_id, display_name, is_captain, joined_at from public.members;

-- 6.5 Contrôle de cohérence cache / journal : ne renvoie QUE les écarts (0 ligne attendue).
create view public.score_cache_drift with (security_invoker = true) as
select t.competition_id,
       t.id                          as team_id,
       ts.total_points               as cached_total,
       coalesce(e.total, 0)          as ledger_total,
       ts.completed_challenges       as cached_completed,
       coalesce(p.completed, 0)      as actual_completed
  from public.teams t
  left join public.team_scores ts on ts.team_id = t.id
  left join (select team_id, sum(points)::integer as total from public.score_events group by team_id) e on e.team_id = t.id
  left join (select team_id, count(*)::integer as completed from public.team_challenge_progress
              where status = 'completed' group by team_id) p on p.team_id = t.id
 where ts.team_id is null
    or ts.total_points <> coalesce(e.total, 0)
    or ts.completed_challenges <> coalesce(p.completed, 0);

-- 6.6 Contrôle : meilleur score de chaque défi = somme des événements rattachés au défi.
create view public.challenge_score_drift with (security_invoker = true) as
select p.competition_id, p.team_id, p.challenge_id, p.best_score,
       coalesce(e.total, 0) as ledger_total
  from public.team_challenge_progress p
  left join (select team_id, challenge_id, sum(points)::integer as total
               from public.score_events where challenge_id is not null
              group by team_id, challenge_id) e
         on e.team_id = p.team_id and e.challenge_id = p.challenge_id
 where p.best_score <> coalesce(e.total, 0);

-- -----------------------------------------------------------------------------
-- 7. Sécurité : RLS, privilèges
-- -----------------------------------------------------------------------------

alter table public.competitions            enable row level security;
alter table public.teams                   enable row level security;
alter table public.members                 enable row level security;
alter table public.challenges              enable row level security;
alter table public.badges                  enable row level security;
alter table public.idempotency_keys        enable row level security;
alter table public.score_events            enable row level security;
alter table public.team_challenge_progress enable row level security;
alter table public.team_badges             enable row level security;
alter table public.team_scores             enable row level security;

-- Lecture publique. Aucune politique d'écriture : seul service_role (BYPASSRLS) écrit.
create policy "lecture publique" on public.competitions            for select to anon, authenticated using (true);
create policy "lecture publique" on public.teams                   for select to anon, authenticated using (true);
create policy "lecture publique" on public.members                 for select to anon, authenticated using (true);
create policy "lecture publique" on public.challenges              for select to anon, authenticated using (true);
create policy "lecture publique" on public.badges                  for select to anon, authenticated using (true);
create policy "lecture publique" on public.score_events            for select to anon, authenticated using (true);
create policy "lecture publique" on public.team_challenge_progress for select to anon, authenticated using (true);
create policy "lecture publique" on public.team_badges             for select to anon, authenticated using (true);
create policy "lecture publique" on public.team_scores             for select to anon, authenticated using (true);
-- idempotency_keys : RLS active sans politique => invisible pour anon/authenticated.

-- Supabase accorde par défaut tous les droits aux rôles d'API : on repart de zéro.
revoke all on all tables in schema public from anon, authenticated;

grant select on public.competitions, public.teams, public.challenges, public.badges,
                public.team_challenge_progress, public.team_badges, public.team_scores
  to anon, authenticated;
-- Privilèges par colonne : l'email des membres et la clé d'idempotence restent invisibles.
grant select (id, team_id, display_name, is_captain, joined_at) on public.members to anon, authenticated;
grant select (id, competition_id, team_id, kind, points, challenge_id, badge_id, reverses_event_id,
              reason, actor, created_at) on public.score_events to anon, authenticated;
grant select on public.leaderboard, public.progress_matrix, public.activity_feed, public.members_public
  to anon, authenticated;

-- service_role : lecture/écriture, mais le journal reste append-only.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke update, delete, truncate on public.score_events from service_role;
revoke update, delete, truncate on public.score_events from anon, authenticated;

-- Fonctions : exécutables uniquement par service_role (côté serveur).
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('_idempotency_begin', '_idempotency_finish', '_lock_for_scoring', '_lock_progress',
                         'submit_challenge_score', 'update_progress', 'add_score_adjustment',
                         'correct_challenge_score', 'award_badge', 'revoke_badge',
                         'set_competition_frozen', 'rebuild_team_scores')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 8. Temps réel Supabase : une seule table légère, team_scores.
--    Chaque point gagné/perdu, chaque défi terminé et chaque changement d'équipe
--    touche exactement UNE ligne de team_scores => une seule notification.
--    Le client relit alors le classement (et le fil d'activité) d'une requête.
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
alter publication supabase_realtime add table public.team_scores;
