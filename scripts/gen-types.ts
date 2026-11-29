/**
 * npm run db:types
 * Applique les migrations sur un PostgreSQL 16 jetable, introspecte le schéma public
 * et écrit src/types/database.ts au format attendu par supabase-js (identique dans
 * sa structure à `supabase gen types typescript`).
 * Sur un projet Supabase, `supabase gen types typescript --local` produit un fichier équivalent.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { applyMigrations, ROOT, startLocalDb } from "./lib/local-db.ts";

const OUT = join(ROOT, "src", "types", "database.ts");

interface Col {
  rel: string; kind: "r" | "v"; name: string; typname: string; typtype: string;
  elemtyp: string | null; notnull: boolean; hasdef: boolean; identity: string; generated: string;
}

let enumNames = new Set<string>();

function tsType(typname: string, elem: string | null = null): string {
  if (elem) return `${tsType(elem)}[]`;
  if (enumNames.has(typname)) return `Database["public"]["Enums"]["${typname}"]`;
  switch (typname) {
    case "int2": case "int4": case "int8": case "float4": case "float8": case "numeric":
      return "number";
    case "bool":
      return "boolean";
    case "json": case "jsonb":
      return "Json";
    case "void":
      return "undefined";
    default:
      return "string"; // text, uuid, timestamptz, date, citext…
  }
}

const q = (s: string) => (/^[a-z_][a-z0-9_]*$/.test(s) ? s : JSON.stringify(s));

async function main(): Promise<void> {
  const db = await startLocalDb("podium-gen-types");
  const client = new pg.Client({ connectionString: db.url });
  try {
    await client.connect();
    await applyMigrations(client);

    const enums = await client.query<{ name: string; labels: string[] }>(`
      select t.typname as name, array_agg(e.enumlabel::text order by e.enumsortorder) as labels
        from pg_type t join pg_enum e on e.enumtypid = t.oid
       where t.typnamespace = 'public'::regnamespace
       group by t.typname order by t.typname`);
    enumNames = new Set(enums.rows.map((e) => e.name));

    const cols = await client.query<Col>(`
      select c.relname as rel, c.relkind as kind, a.attname as name,
             t.typname, t.typtype, et.typname as elemtyp,
             a.attnotnull as notnull, a.atthasdef as hasdef,
             a.attidentity as identity, a.attgenerated as generated
        from pg_attribute a
        join pg_class c on c.oid = a.attrelid
        join pg_type t on t.oid = a.atttypid
        left join pg_type et on et.oid = t.typelem and t.typcategory = 'A'
       where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v')
         and a.attnum > 0 and not a.attisdropped
       order by c.relname, a.attnum`);

    const fks = await client.query<{
      rel: string; name: string; cols: string[]; ref: string; refcols: string[]; one: boolean;
    }>(`
      select src.relname as rel, con.conname as name,
             array(select attname::text from unnest(con.conkey) with ordinality k(n, o)
                     join pg_attribute on attrelid = con.conrelid and attnum = k.n order by k.o) as cols,
             ref.relname as ref,
             array(select attname::text from unnest(con.confkey) with ordinality k(n, o)
                     join pg_attribute on attrelid = con.confrelid and attnum = k.n order by k.o) as refcols,
             exists (select 1 from pg_index i where i.indrelid = con.conrelid and i.indisunique
                       and i.indpred is null and i.indkey::int2[] <@ con.conkey) as one
        from pg_constraint con
        join pg_class src on src.oid = con.conrelid
        join pg_class ref on ref.oid = con.confrelid
       where con.contype = 'f' and con.connamespace = 'public'::regnamespace
       order by src.relname, con.conname`);

    const fns = await client.query<{
      name: string; argnames: string[] | null; argtypes: string[]; nargdefaults: number; rettype: string; retset: boolean;
    }>(`
      select p.proname as name, p.proargnames as argnames,
             array(select t.typname::text from unnest(p.proargtypes) with ordinality a(oid, o)
                     join pg_type t on t.oid = a.oid order by a.o) as argtypes,
             p.pronargdefaults as nargdefaults, rt.typname as rettype, p.proretset as retset
        from pg_proc p join pg_type rt on rt.oid = p.prorettype
       where p.pronamespace = 'public'::regnamespace
         and rt.typname <> 'trigger'
         and p.proname not like '\\_%'          -- fonctions internes exclues de l'API
       order by p.proname`);

    // --- Construction du fichier ---
    const byRel = new Map<string, Col[]>();
    for (const c of cols.rows) byRel.set(c.rel, [...(byRel.get(c.rel) ?? []), c]);
    const rels = (kind: "r" | "v") => [...byRel.entries()].filter(([, c]) => c[0]?.kind === kind);

    const relationships = (rel: string, indent: string) => {
      const list = fks.rows.filter((f) => f.rel === rel);
      if (list.length === 0) return "[]";
      return `[\n${list.map((f) => `${indent}  {
${indent}    foreignKeyName: ${JSON.stringify(f.name)}
${indent}    columns: ${JSON.stringify(f.cols)}
${indent}    isOneToOne: ${f.one}
${indent}    referencedRelation: ${JSON.stringify(f.ref)}
${indent}    referencedColumns: ${JSON.stringify(f.refcols)}
${indent}  },`).join("\n")}\n${indent}]`;
    };

    const I = "      ";
    const tables = rels("r").map(([rel, c]) => {
      const row = c.map((x) => `${I}    ${q(x.name)}: ${tsType(x.typname, x.elemtyp)}${x.notnull ? "" : " | null"}`).join("\n");
      const ins = c.map((x) => {
        if (x.identity === "a" || x.generated === "s") return `${I}    ${q(x.name)}?: never`;
        const opt = !x.notnull || x.hasdef || x.identity === "d";
        return `${I}    ${q(x.name)}${opt ? "?" : ""}: ${tsType(x.typname, x.elemtyp)}${x.notnull ? "" : " | null"}`;
      }).join("\n");
      const upd = c.map((x) => {
        if (x.identity === "a" || x.generated === "s") return `${I}    ${q(x.name)}?: never`;
        return `${I}    ${q(x.name)}?: ${tsType(x.typname, x.elemtyp)}${x.notnull ? "" : " | null"}`;
      }).join("\n");
      return `${I}${q(rel)}: {
${I}  Row: {
${row}
${I}  }
${I}  Insert: {
${ins}
${I}  }
${I}  Update: {
${upd}
${I}  }
${I}  Relationships: ${relationships(rel, I + "  ")}
${I}}`;
    }).join("\n");

    const views = rels("v").map(([rel, c]) => {
      // Comme le CLI Supabase : toutes les colonnes de vue sont potentiellement nulles.
      const row = c.map((x) => `${I}    ${q(x.name)}: ${tsType(x.typname, x.elemtyp)} | null`).join("\n");
      return `${I}${q(rel)}: {
${I}  Row: {
${row}
${I}  }
${I}  Relationships: []
${I}}`;
    }).join("\n");

    const functions = fns.rows.map((f) => {
      const names = f.argnames ?? [];
      const firstDefault = f.argtypes.length - f.nargdefaults;
      const args = f.argtypes.map((t, i) =>
        `${I}    ${q(names[i] ?? `arg${i}`)}${i >= firstDefault ? "?" : ""}: ${tsType(t)}`).join("\n");
      const ret = tsType(f.rettype) + (f.retset ? "[]" : "");
      return `${I}${q(f.name)}: {
${I}  Args: ${args ? `{\n${args}\n${I}  }` : "never"}
${I}  Returns: ${ret}
${I}}`;
    }).join("\n");

    const enumsTs = enums.rows.map((e) =>
      `${I}${q(e.name)}: ${e.labels.map((l) => JSON.stringify(l)).join(" | ")}`).join("\n");
    const enumConsts = enums.rows.map((e) =>
      `      ${q(e.name)}: [${e.labels.map((l) => JSON.stringify(l)).join(", ")}],`).join("\n");

    const out = `// ⚠️ Fichier GÉNÉRÉ par \`npm run db:types\` (scripts/gen-types.ts) — ne pas modifier à la main.
// Source : supabase/migrations/*.sql

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12"
  }
  public: {
    Tables: {
${tables}
    }
    Views: {
${views}
    }
    Functions: {
${functions}
    }
    Enums: {
${enumsTs}
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof (PublicSchema["Tables"] & PublicSchema["Views"])> =
  (PublicSchema["Tables"] & PublicSchema["Views"])[T] extends { Row: infer R } ? R : never

export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]

export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]

export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]

export type Functions<T extends keyof PublicSchema["Functions"]> = PublicSchema["Functions"][T]

export const Constants = {
  public: {
    Enums: {
${enumConsts}
    },
  },
} as const
`;
    writeFileSync(OUT, out);
    console.log(`✔ ${OUT} généré (${rels("r").length} tables, ${rels("v").length} vues, ${fns.rows.length} fonctions, ${enums.rows.length} enums)`);
  } finally {
    await client.end().catch(() => {});
    db.stop();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
