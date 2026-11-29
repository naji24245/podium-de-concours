-- =============================================================================
--  Amorçage d'un PostgreSQL 16 « nu » pour imiter Supabase (tests locaux UNIQUEMENT).
--  Ne jamais appliquer sur un projet Supabase : ces objets y existent déjà.
--  Utilisé par scripts/db-check.ts et scripts/gen-types.ts.
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

grant usage on schema public to anon, authenticated, service_role;

-- Comme Supabase : droits par défaut généreux sur le schéma public.
-- La migration doit donc les restreindre explicitement (c'est vérifié par db:check).
alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- Publication utilisée par Supabase Realtime.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
