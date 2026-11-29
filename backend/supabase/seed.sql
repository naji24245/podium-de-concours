-- =============================================================================
--  Données de démonstration — REJOUABLE.
--  * Identifiants fixes + ON CONFLICT DO NOTHING pour le référentiel.
--  * Toutes les écritures de points passent par les fonctions métier avec des clés
--    d'idempotence fixes : rejouer ce fichier n'ajoute aucun point (c'est d'ailleurs
--    vérifié par npm run db:check, qui l'applique deux fois).
--
--  Scénario : 1 compétition, 8 équipes (dont 1 inactive), 4 membres par équipe,
--  5 défis (le 5e pas encore ouvert), 6 badges, scores variés, une amélioration de
--  score, une requête rejouée, une tentative sans amélioration, un badge retiré,
--  une pénalité, un bonus et une correction de score de défi.
-- =============================================================================

-- Compétition (fenêtre relative à la date du premier chargement)
insert into public.competitions (id, name, slug, starts_at, ends_at)
values ('11111111-1111-4111-8111-111111111111', 'Nuit de l''Info — Podium', 'nuit-info-podium',
        date_trunc('day', now()) - interval '1 day', date_trunc('day', now()) + interval '60 days')
on conflict (id) do nothing;

-- Équipes (couleurs choisies pour un contraste ≥ 4.5:1 sur fond blanc)
insert into public.teams (id, competition_id, name, slug, avatar_url, avatar_alt, color, status) values
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Les Noctambules',  'les-noctambules',  '/avatars/les-noctambules.svg',  'Logo des Noctambules : une chouette posée sur un croissant de lune', '#1F4E9E', 'active'),
  ('a0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Bit Busters',      'bit-busters',      '/avatars/bit-busters.svg',      'Logo de Bit Busters : un éclair qui brise un octet',                  '#B3261E', 'active'),
  ('a0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Café Crème',       'cafe-creme',       '/avatars/cafe-creme.svg',       'Logo de Café Crème : une tasse fumante en forme d''accolades',        '#6B4226', 'active'),
  ('a0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Null Pointers',    'null-pointers',    '/avatars/null-pointers.svg',    'Logo de Null Pointers : une flèche pointant vers un cercle vide',     '#2E7D32', 'active'),
  ('a0000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'Les Lucioles',     'les-lucioles',     '/avatars/les-lucioles.svg',     'Logo des Lucioles : un insecte lumineux dans la nuit',                '#7A5C00', 'active'),
  ('a0000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'Pixel Pirates',    'pixel-pirates',    '/avatars/pixel-pirates.svg',    'Logo de Pixel Pirates : un drapeau pirate en pixels',                 '#5B2A86', 'active'),
  ('a0000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'Les Insomniaques', 'les-insomniaques', '/avatars/les-insomniaques.svg', 'Logo des Insomniaques : un réveil affichant trois heures du matin',   '#00695C', 'active'),
  ('a0000000-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'Équipe Fantôme',   'equipe-fantome',   '/avatars/equipe-fantome.svg',   'Logo de l''Équipe Fantôme : un fantôme stylisé en pointillés',        '#545454', 'inactive')
on conflict (id) do nothing;

-- Membres : 4 par équipe, le premier est capitaine, emails pour les deux premiers seulement.
insert into public.members (id, team_id, display_name, email, is_captain)
select md5('podium-seed:member:' || t.slug || ':' || m.n)::uuid,
       t.id,
       (array['Alex', 'Camille', 'Dominique', 'Sacha', 'Noa', 'Charlie', 'Eden', 'Lou'])[((t.rn + m.n) % 8) + 1]
         || ' ' || upper(left(t.slug, 1)) || '.' || m.n,
       case when m.n <= 2 then 'membre' || m.n || '@' || t.slug || '.example.org' end,
       m.n = 1
  from (select id, slug, row_number() over (order by id) as rn
          from public.teams where competition_id = '11111111-1111-4111-8111-111111111111') t
 cross join generate_series(1, 4) as m(n)
on conflict (id) do nothing;

-- Défis : les 4 premiers ouverts, le 5e ouvre dans 2 jours.
insert into public.challenges (id, competition_id, position, title, description, max_points, opens_at, closes_at) values
  ('c0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 1, 'Accessibilité d''abord',  'Atteindre WCAG 2.2 AA sur la page d''accueil.', 100, date_trunc('day', now()) - interval '1 day', date_trunc('day', now()) + interval '30 days'),
  ('c0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 2, 'Éco-conception',          'Page de moins de 500 Ko.',                      150, date_trunc('day', now()) - interval '1 day', date_trunc('day', now()) + interval '30 days'),
  ('c0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 3, 'Temps réel',              'Classement mis à jour sans rechargement.',      200, date_trunc('day', now()) - interval '1 day', date_trunc('day', now()) + interval '30 days'),
  ('c0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 4, 'Sécurité',                'Aucune faille OWASP Top 10.',                   250, date_trunc('day', now()) - interval '1 day', date_trunc('day', now()) + interval '30 days'),
  ('c0000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 5, 'Grand final',             'Démonstration devant le jury.',                 300, date_trunc('day', now()) + interval '2 days', date_trunc('day', now()) + interval '30 days')
on conflict (id) do nothing;

-- Badges (dont un honorifique sans bonus)
insert into public.badges (id, competition_id, code, name, description, icon_url, icon_alt, bonus_points) values
  ('b0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'premier-sang',    'Premier sang',     'Première équipe à terminer un défi.',  '/badges/premier-sang.svg',    'Icône : une goutte et le chiffre 1',  25),
  ('b0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'perfectionniste', 'Perfectionniste',  'Score maximal sur un défi.',           '/badges/perfectionniste.svg', 'Icône : une cible touchée au centre', 50),
  ('b0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'eclair',          'Éclair',           'Défi terminé en moins d''une heure.',  '/badges/eclair.svg',          'Icône : un éclair jaune',             30),
  ('b0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'inclusif',        'Inclusif',         'Audit d''accessibilité sans erreur.',  '/badges/inclusif.svg',        'Icône : deux mains qui se serrent',   40),
  ('b0000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'entraide',        'Entraide',         'A aidé une autre équipe.',             '/badges/entraide.svg',        'Icône : un cœur entre deux bulles',   20),
  ('b0000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'noctambule',      'Noctambule',       'Présent à 4 h du matin (honorifique).','/badges/noctambule.svg',      'Icône : une lune et des étoiles',      0)
on conflict (id) do nothing;

-- Points : uniquement via les fonctions métier (idempotentes).
do $$
declare
  c  constant uuid := '11111111-1111-4111-8111-111111111111';
  t1 constant uuid := 'a0000000-0000-4000-8000-000000000001';
  t2 constant uuid := 'a0000000-0000-4000-8000-000000000002';
  t3 constant uuid := 'a0000000-0000-4000-8000-000000000003';
  t4 constant uuid := 'a0000000-0000-4000-8000-000000000004';
  t5 constant uuid := 'a0000000-0000-4000-8000-000000000005';
  t6 constant uuid := 'a0000000-0000-4000-8000-000000000006';
  t7 constant uuid := 'a0000000-0000-4000-8000-000000000007';
  d1 constant uuid := 'c0000000-0000-4000-8000-000000000001';
  d2 constant uuid := 'c0000000-0000-4000-8000-000000000002';
  d3 constant uuid := 'c0000000-0000-4000-8000-000000000003';
  d4 constant uuid := 'c0000000-0000-4000-8000-000000000004';
  b_premier  constant uuid := 'b0000000-0000-4000-8000-000000000001';
  b_perfect  constant uuid := 'b0000000-0000-4000-8000-000000000002';
  b_eclair   constant uuid := 'b0000000-0000-4000-8000-000000000003';
  b_inclusif constant uuid := 'b0000000-0000-4000-8000-000000000004';
  b_entraide constant uuid := 'b0000000-0000-4000-8000-000000000005';
  b_nocta    constant uuid := 'b0000000-0000-4000-8000-000000000006';
begin
  -- Scores variés
  perform public.submit_challenge_score('seed:score:t1-d1', t1, d1, 100, 'Jury A');
  perform public.submit_challenge_score('seed:score:t1-d2', t1, d2, 120, 'Jury B');
  perform public.submit_challenge_score('seed:score:t1-d3', t1, d3, 150, 'Jury A');
  perform public.submit_challenge_score('seed:score:t2-d1', t2, d1,  60, 'Jury A');
  perform public.submit_challenge_score('seed:score:t2-d2', t2, d2, 150, 'Jury B');
  perform public.submit_challenge_score('seed:score:t3-d1', t3, d1,  80, 'Jury C');
  perform public.submit_challenge_score('seed:score:t3-d4', t3, d4, 200, 'Jury C');
  perform public.submit_challenge_score('seed:score:t4-d1', t4, d1,  45, 'Jury A');
  perform public.submit_challenge_score('seed:score:t4-d2', t4, d2,  90, 'Jury B', 70::smallint);
  perform public.submit_challenge_score('seed:score:t5-d3', t5, d3, 180, 'Jury C');
  perform public.submit_challenge_score('seed:score:t6-d1', t6, d1,  70, 'Jury A');
  perform public.submit_challenge_score('seed:score:t7-d2', t7, d2,  30, 'Jury B', 20::smallint);

  -- Amélioration de score : 60 -> 85 sur le défi 1 pour Bit Busters (+25 seulement)
  perform public.submit_challenge_score('seed:score:t2-d1-retry', t2, d1, 85, 'Jury A');
  -- Nouvelle tentative moins bonne : tentative comptée, 0 point
  perform public.submit_challenge_score('seed:score:t2-d1-retry2', t2, d1, 50, 'Jury A');
  -- Requête rejouée (double clic / nouvelle tentative réseau) : même clé => 0 point
  perform public.submit_challenge_score('seed:score:t3-d1', t3, d1, 80, 'Jury C');

  -- Progression déclarée sans score
  perform public.update_progress('seed:progress:t6-d2', t6, d2, 'in_progress', 40::smallint, 'Jury B');
  perform public.update_progress('seed:progress:t7-d1', t7, d1, 'in_progress', 10::smallint, 'Jury A');

  -- Badges
  perform public.award_badge('seed:badge:t1-premier',  t1, b_premier,  'Jury A');
  perform public.award_badge('seed:badge:t1-perfect',  t1, b_perfect,  'Jury A');
  perform public.award_badge('seed:badge:t2-perfect',  t2, b_perfect,  'Jury B');
  perform public.award_badge('seed:badge:t3-eclair',   t3, b_eclair,   'Jury C');
  perform public.award_badge('seed:badge:t4-inclusif', t4, b_inclusif, 'Jury A');
  perform public.award_badge('seed:badge:t5-entraide', t5, b_entraide, 'Jury C');
  perform public.award_badge('seed:badge:t6-nocta',    t6, b_nocta,    'Jury B');
  -- Badge retiré : attribué par erreur à Café Crème
  perform public.award_badge('seed:badge:t3-inclusif', t3, b_inclusif, 'Jury C');
  perform public.revoke_badge('seed:revoke:t3-inclusif', t3, b_inclusif,
                              'Attribué par erreur : l''audit comportait 3 erreurs de contraste', 'Jury C');

  -- Pénalité et bonus
  perform public.add_score_adjustment('seed:penalty:t5', t5, 'penalty',
                                     'Soumission après l''heure limite', 'Jury C', -20);
  perform public.add_score_adjustment('seed:bonus:t4', t4, 'bonus', 'Prix du public', 'Jury B', 15);

  -- Correction d'une erreur de saisie sur un défi (150 au lieu de 140 pour les Noctambules)
  perform public.correct_challenge_score('seed:correct:t1-d3', t1, d3, 140,
                                         'Erreur de saisie du jury (140 et non 150)', 'Jury A');

  -- Annulation exacte d'un bonus saisi en double (événement inverse)
  perform public.add_score_adjustment('seed:bonus:t6-dup', t6, 'bonus', 'Bonus présentation', 'Jury B', 10);
  perform public.add_score_adjustment(
    'seed:reverse:t6-dup', t6, 'correction', 'Bonus saisi en double', 'Jury B', null,
    (select id from public.score_events where idempotency_key = 'seed:bonus:t6-dup'));
end $$;
