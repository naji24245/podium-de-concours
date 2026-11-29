/**
 * npm run db:check
 * Démarre un PostgreSQL 16 jetable, applique migrations + seed (deux fois, pour
 * prouver qu'il est rejouable), puis vérifie les invariants du podium.
 * Code de sortie ≠ 0 si une vérification échoue.
 */
import assert from "node:assert/strict";
import { basename } from "node:path";
import pg from "pg";
import { applyFile, applyMigrations, SEED_FILE, startLocalDb } from "./lib/local-db.ts";

const SEED_COMPETITION = "11111111-1111-4111-8111-111111111111";
const T = (n: number) => `a0000000-0000-4000-8000-00000000000${n}`;
const D = (n: number) => `c0000000-0000-4000-8000-00000000000${n}`;

// Totaux attendus après le seed (voir supabase/seed.sql)
const EXPECTED_SEED_TOTALS: Record<string, number> = {
  [T(1)]: 435, [T(2)]: 285, [T(3)]: 310, [T(4)]: 190,
  [T(5)]: 180, [T(6)]: 70,  [T(7)]: 30,  [T(8)]: 0,
};

type Result = { name: string; ok: boolean; detail?: string };
const results: Result[] = [];

async function check(name: string, fn: () => Promise<string | void>): Promise<void> {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail: detail ?? undefined });
    console.log(`  ✔ ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    results.push({ name, ok: false, detail });
    console.log(`  ✘ ${name}\n      ${detail}`);
  }
}

/** Exécute fn et exige une erreur PostgreSQL de code SQLSTATE donné. */
async function expectPgError(code: string, fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (err) {
    const e = err as { code?: string; message?: string };
    assert.equal(e.code, code, `SQLSTATE attendu ${code}, obtenu ${e.code} (${e.message})`);
    return `${code} : ${e.message}`;
  }
  throw new Error(`une erreur ${code} était attendue, mais l'opération a réussi`);
}

/** Exécute fn dans une transaction annulée, sous un rôle donné. */
async function asRole<R>(client: pg.Client, role: string, fn: () => Promise<R>): Promise<R> {
  await client.query("begin");
  try {
    await client.query(`set local role ${role}`);
    return await fn();
  } finally {
    await client.query("rollback");
  }
}

async function scalar<V = unknown>(client: pg.Client | pg.Pool, sql: string, params: unknown[] = []): Promise<V> {
  const { rows } = await client.query(sql, params);
  return Object.values(rows[0] ?? {})[0] as V;
}

async function snapshot(client: pg.Client) {
  const { rows } = await client.query(
    `select team_id, total_points, completed_challenges from team_scores order by team_id`,
  );
  const events = await scalar<number>(client, "select count(*)::int from score_events");
  return { rows, events };
}

async function main(): Promise<void> {
  console.log("▶ Démarrage de PostgreSQL 16 (Docker)…");
  const db = await startLocalDb("podium-db-check");
  const client = new pg.Client({ connectionString: db.url });
  // Les écritures concurrentes passent par service_role, comme en production.
  const pool = new pg.Pool({ connectionString: db.url, max: 25, options: "-c role=service_role" });

  try {
    await client.connect();

    console.log("▶ Migrations et seed");
    await check("migrations appliquées", async () => {
      const files = await applyMigrations(client);
      return files.map((f) => basename(f)).join(", ");
    });

    let first: Awaited<ReturnType<typeof snapshot>> | undefined;
    await check("seed appliqué", async () => {
      await applyFile(client, SEED_FILE);
      first = await snapshot(client);
      return `${first.events} événements de points`;
    });

    await check("seed rejouable (2e passage : aucun changement)", async () => {
      await applyFile(client, SEED_FILE);
      const second = await snapshot(client);
      assert.deepEqual(second, first);
      return "totaux et nombre d'événements identiques";
    });

    await check("contenu du seed conforme", async () => {
      const counts = await client.query(`
        select (select count(*) from competitions)::int as competitions,
               (select count(*) from teams)::int as teams,
               (select count(*) from teams where status = 'inactive')::int as inactive,
               (select count(*) from members)::int as members,
               (select min(n) from (select count(*) n from members group by team_id) x)::int as min_members,
               (select count(*) from challenges)::int as challenges,
               (select count(*) from badges)::int as badges,
               (select count(*) from team_badges where revoked_at is not null)::int as revoked,
               (select count(*) from score_events where kind = 'penalty')::int as penalties,
               (select count(*) from score_events where kind = 'bonus')::int as bonuses`);
      assert.deepEqual(counts.rows[0], {
        competitions: 1, teams: 8, inactive: 1, members: 32, min_members: 4,
        challenges: 5, badges: 6, revoked: 1, penalties: 1, bonuses: 2,
      });
      const { rows } = await client.query(
        `select team_id, total_points, rank from leaderboard where competition_id = $1`, [SEED_COMPETITION]);
      for (const r of rows) assert.equal(r.total_points, EXPECTED_SEED_TOTALS[r.team_id], `total de ${r.team_id}`);
      const leader = rows.find((r) => r.rank === 1);
      assert.equal(leader?.team_id, T(1), "Les Noctambules doivent être 1ers");
      assert.equal(rows.find((r) => r.team_id === T(8))?.rank, null, "l'équipe inactive n'est pas classée");
      // amélioration 60 -> 85 puis tentative à 50 : 3 tentatives, meilleur score 85
      const p = await client.query(
        `select best_score, attempts from team_challenge_progress where team_id = $1 and challenge_id = $2`,
        [T(2), D(1)]);
      assert.deepEqual(p.rows[0], { best_score: 85, attempts: 3 });
      return "8 équipes, 32 membres, totaux et rangs attendus";
    });

    console.log("▶ Cohérence cache / historique");
    await check("zéro écart entre le cache et l'historique", async () => {
      assert.equal(await scalar<number>(client, "select count(*)::int from score_cache_drift"), 0);
      assert.equal(await scalar<number>(client, "select count(*)::int from challenge_score_drift"), 0);
      assert.equal(await scalar<number>(client, "select rebuild_team_scores($1)", [SEED_COMPETITION]), 0);
      return "score_cache_drift et challenge_score_drift vides, rebuild = 0 correction";
    });

    await check("un cache corrompu est détecté puis reconstruit", async () => {
      await client.query("update team_scores set total_points = total_points + 999 where team_id = $1", [T(3)]);
      assert.equal(await scalar<number>(client, "select count(*)::int from score_cache_drift"), 1);
      assert.equal(await scalar<number>(client, "select rebuild_team_scores($1)", [SEED_COMPETITION]), 1);
      assert.equal(await scalar<number>(client, "select count(*)::int from score_cache_drift"), 0);
      assert.equal(await scalar<number>(client, "select total_points from team_scores where team_id = $1", [T(3)]), 310);
      return "écart de 999 détecté, 1 ligne reconstruite";
    });

    console.log("▶ Historique append-only");
    await check("UPDATE sur score_events refusé (même superutilisateur)", () =>
      expectPgError("PD001", () => client.query("update score_events set points = 9999 where id = 1")));
    await check("DELETE sur score_events refusé", () =>
      expectPgError("PD001", () => client.query("delete from score_events where id = 1")));
    await check("TRUNCATE sur score_events refusé", () =>
      expectPgError("PD001", () => client.query("truncate score_events cascade")));
    await check("UPDATE refusé à service_role par les privilèges", () =>
      expectPgError("42501", () =>
        asRole(client, "service_role", () => client.query("update score_events set points = 1 where id = 1"))));

    console.log("▶ Idempotence");
    await check("rejouer la même clé rapporte 0 point", async () => {
      const before = await scalar<number>(client, "select total_points from team_scores where team_id = $1", [T(1)]);
      const res = await scalar<Record<string, unknown>>(
        client, "select submit_challenge_score('seed:score:t1-d1', $1, $2, 100, 'Jury A')", [T(1), D(1)]);
      assert.equal(res.replayed, true);
      assert.equal(res.points_awarded, 0);
      const after = await scalar<number>(client, "select total_points from team_scores where team_id = $1", [T(1)]);
      assert.equal(after, before);
      return `replayed=true, points_awarded=0, total inchangé (${after})`;
    });
    await check("même clé avec un autre contenu refusée", () =>
      expectPgError("PD005", () =>
        client.query("select submit_challenge_score('seed:score:t1-d1', $1, $2, 90, 'Jury A')", [T(1), D(1)])));
    await check("un score inférieur au meilleur rapporte 0 point", async () => {
      const res = await scalar<Record<string, unknown>>(
        client, "select submit_challenge_score('check:lower-score', $1, $2, 10, 'Jury A')", [T(1), D(1)]);
      assert.equal(res.points_awarded, 0);
      assert.equal(res.best_score, 100);
      return "tentative comptée, meilleur score conservé";
    });

    // Compétition dédiée aux tests d'écriture
    const comp = await scalar<string>(client, `
      insert into competitions (name, slug, starts_at, ends_at)
      values ('Test', 'check', now() - interval '1 hour', now() + interval '1 day') returning id`);
    const team = await scalar<string>(client, `
      insert into teams (competition_id, name, slug, avatar_url, avatar_alt)
      values ($1, 'Équipe test', 'equipe-test', '/a.svg', 'Avatar de test') returning id`, [comp]);
    const challenge = await scalar<string>(client, `
      insert into challenges (competition_id, position, title, max_points, opens_at, closes_at)
      values ($1, 1, 'Défi test', 1000, now() - interval '1 hour', now() + interval '1 day') returning id`, [comp]);
    const total = () => scalar<number>(client, "select total_points from team_scores where team_id = $1", [team]);

    console.log("▶ Concurrence (20 connexions simultanées, rôle service_role)");
    await check("20 bonus concurrents sur la même équipe : total exact", async () => {
      assert.equal(await scalar<string>(pool, "select current_user"), "service_role");
      await Promise.all(Array.from({ length: 20 }, (_, i) =>
        pool.query("select add_score_adjustment($1, $2, 'bonus', 'Test concurrence', 'check', 7)",
                   [`check:bonus:${i}`, team])));
      assert.equal(await total(), 140);
      return "20 × 7 = 140";
    });
    await check("20 scores concurrents sur le même défi : seul le meilleur compte", async () => {
      await Promise.all(Array.from({ length: 20 }, (_, i) =>
        pool.query("select submit_challenge_score($1, $2, $3, $4, 'check')",
                   [`check:score:${i}`, team, challenge, (i + 1) * 10])));
      const p = await client.query(
        "select best_score, attempts from team_challenge_progress where team_id = $1", [team]);
      assert.deepEqual(p.rows[0], { best_score: 200, attempts: 20 });
      assert.equal(await total(), 340);
      return "meilleur score 200, 20 tentatives, total 140 + 200 = 340";
    });
    await check("10 envois simultanés de la même clé : appliqué une seule fois", async () => {
      const res = await Promise.all(Array.from({ length: 10 }, () =>
        pool.query("select add_score_adjustment('check:double-click', $1, 'bonus', 'Double clic', 'check', 5) as r",
                   [team])));
      const awarded = res.reduce((s, r) => s + Number(r.rows[0].r.points_awarded), 0);
      assert.equal(awarded, 5);
      assert.equal(await total(), 345);
      return "1 application, 9 rejeux à 0 point";
    });
    await check("aucun écart après les écritures concurrentes", async () => {
      assert.equal(await scalar<number>(client, "select count(*)::int from score_cache_drift"), 0);
      assert.equal(await scalar<number>(client, "select count(*)::int from challenge_score_drift"), 0);
    });

    console.log("▶ Intégrité");
    await check("score supérieur au maximum refusé", () =>
      expectPgError("PD006", () =>
        client.query("select submit_challenge_score('check:oob-high', $1, $2, 1001, 'check')", [team, challenge])));
    await check("score négatif refusé", () =>
      expectPgError("PD006", () =>
        client.query("select submit_challenge_score('check:oob-low', $1, $2, -1, 'check')", [team, challenge])));
    await check("best_score hors bornes refusé même en écriture directe", () =>
      expectPgError("PD006", () =>
        client.query("update team_challenge_progress set best_score = 5000 where team_id = $1", [team])));
    await check("pénalité positive refusée (fonction)", () =>
      expectPgError("PD006", () =>
        client.query("select add_score_adjustment('check:pen+', $1, 'penalty', 'Retard', 'check', 10)", [team])));
    await check("pénalité positive refusée (CHECK de la table)", () =>
      expectPgError("23514", () => client.query(
        `insert into score_events (competition_id, team_id, kind, points, reason, actor)
         values ($1, $2, 'penalty', 10, 'Retard', 'check')`, [comp, team])));
    await check("bonus sans justification refusé", () =>
      expectPgError("PD006", () =>
        client.query("select add_score_adjustment('check:no-reason', $1, 'bonus', '', 'check', 10)", [team])));
    await check("points refusés pour une équipe inactive", () =>
      expectPgError("PD003", () =>
        client.query("select add_score_adjustment('check:inactive', $1, 'bonus', 'Essai', 'check', 10)", [T(8)])));
    await check("défi d'une autre compétition refusé", () =>
      expectPgError("PD006", () =>
        client.query("select submit_challenge_score('check:cross', $1, $2, 10, 'check')", [team, D(1)])));
    await check("défi pas encore ouvert refusé", () =>
      expectPgError("PD004", () =>
        client.query("select submit_challenge_score('check:closed', $1, $2, 10, 'check')", [T(1), D(5)])));

    await check("ajout sur une compétition gelée refusé", async () => {
      await client.query("select set_competition_frozen($1, true)", [comp]);
      const detail = await expectPgError("PD002", () =>
        client.query("select add_score_adjustment('check:frozen', $1, 'bonus', 'Gelé', 'check', 10)", [team]));
      await expectPgError("PD002", () =>
        client.query("select submit_challenge_score('check:frozen-score', $1, $2, 500, 'check')", [team, challenge]));
      await expectPgError("PD002", () => client.query(
        `insert into score_events (competition_id, team_id, kind, points, reason, actor)
         values ($1, $2, 'bonus', 10, 'Contournement', 'check')`, [comp, team]));
      assert.equal(await total(), 345);
      await client.query("select set_competition_frozen($1, false)", [comp]);
      return detail;
    });

    console.log("▶ Sécurité (RLS et privilèges)");
    await check("anon lit le classement mais pas les emails", async () => {
      await asRole(client, "anon", async () => {
        const n = await scalar<number>(client, "select count(*)::int from leaderboard where competition_id = $1", [SEED_COMPETITION]);
        assert.equal(n, 8);
        assert.ok(await scalar<number>(client, "select count(*)::int from members_public") >= 32);
        assert.ok(await scalar<number>(client, "select count(*)::int from activity_feed") > 0);
      });
      await expectPgError("42501", () => asRole(client, "anon", () => client.query("select email from members")));
      await expectPgError("42501", () => asRole(client, "anon", () => client.query("select * from members")));
      await expectPgError("42501", () => asRole(client, "anon", () => client.query("select idempotency_key from score_events")));
      await expectPgError("42501", () => asRole(client, "anon", () => client.query("select * from idempotency_keys")));
      return "leaderboard / members_public / activity_feed lisibles ; email et clés masqués";
    });
    await check("anon et authenticated ne peuvent pas écrire", async () => {
      for (const role of ["anon", "authenticated"]) {
        await expectPgError("42501", () => asRole(client, role, () =>
          client.query("select add_score_adjustment('check:anon', $1, 'bonus', 'Pirate', 'x', 1000)", [T(1)])));
        await expectPgError("42501", () => asRole(client, role, () =>
          client.query("update team_scores set total_points = 99999")));
        await expectPgError("42501", () => asRole(client, role, () =>
          client.query("insert into teams (competition_id, name, slug, avatar_url, avatar_alt) values ($1, 'X', 'x', '/x', 'xxx')",
                       [SEED_COMPETITION])));
      }
      return "fonctions, UPDATE et INSERT refusés";
    });
    await check("RLS activée sur toutes les tables", async () => {
      const missing = await client.query(
        "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
      assert.deepEqual(missing.rows, []);
    });
    await check("temps réel : seule team_scores est publiée", async () => {
      const { rows } = await client.query(
        "select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1");
      assert.deepEqual(rows.map((r) => r.tablename), ["team_scores"]);
    });

    console.log("▶ Performance");
    await check("chaque clé étrangère est couverte par un index", async () => {
      const { rows } = await client.query(`
        select c.conrelid::regclass::text as tbl, c.conname
          from pg_constraint c
         where c.contype = 'f' and c.connamespace = 'public'::regnamespace
           and not exists (
             select 1 from pg_index i
              where i.indrelid = c.conrelid
                and (
                  -- index dont les premières colonnes sont exactement celles de la FK
                  ((i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey
                   and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] <@ c.conkey)
                  -- ou index unique total portant sur un sous-ensemble des colonnes de la FK
                  -- (ex. PK team_scores(team_id) pour la FK (team_id, competition_id))
                  or (i.indisunique and i.indpred is null
                      and i.indkey::int2[] <@ c.conkey and 0 <> all (i.indkey::int2[]))
                ))`);
      assert.deepEqual(rows, [], `FK sans index : ${JSON.stringify(rows)}`);
      return "toutes couvertes";
    });
    await check("le classement utilise l'index de tri", async () => {
      await client.query("set enable_seqscan = off");
      const { rows } = await client.query(
        "explain select * from leaderboard where competition_id = $1", [SEED_COMPETITION]);
      await client.query("reset enable_seqscan");
      const plan = rows.map((r) => r["QUERY PLAN"]).join("\n");
      assert.match(plan, /team_scores_leaderboard_idx/);
      return "team_scores_leaderboard_idx";
    });
  } finally {
    await pool.end().catch(() => {});
    await client.end().catch(() => {});
    db.stop();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} vérifications réussies.`);
  if (failed.length > 0) {
    console.log("Échecs :");
    for (const f of failed) console.log(`  - ${f.name}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
