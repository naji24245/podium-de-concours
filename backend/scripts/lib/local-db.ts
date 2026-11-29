/**
 * Base PostgreSQL 16 jetable dans Docker, pour les vérifications et la génération de types.
 * Le mot de passe est aléatoire à chaque lancement et le port est choisi par Docker
 * (lié à 127.0.0.1 uniquement) : aucun secret ni port en dur.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import pg from "pg";

export const ROOT = resolve(import.meta.dirname, "..", "..");
const SUPABASE_DIR = join(ROOT, "supabase");

export interface LocalDb {
  url: string;
  stop(): void;
}

function docker(args: string[], opts: { quiet?: boolean } = {}): string {
  return execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", opts.quiet ? "ignore" : "pipe"],
  }).trim();
}

export async function startLocalDb(containerName: string): Promise<LocalDb> {
  const image = process.env.LOCAL_DB_IMAGE ?? "postgres:16-alpine";
  const password = randomBytes(18).toString("hex");

  try {
    docker(["rm", "-f", containerName], { quiet: true });
  } catch {
    /* conteneur absent : rien à faire */
  }
  docker([
    "run", "-d", "--rm",
    "--name", containerName,
    "-e", `POSTGRES_PASSWORD=${password}`,
    "-p", "127.0.0.1::5432",
    image,
    "-c", "max_connections=100",
  ]);

  const stop = () => {
    if (process.env.KEEP_DB === "1") {
      console.log(`(KEEP_DB=1) conteneur ${containerName} conservé`);
      return;
    }
    try {
      docker(["rm", "-f", containerName], { quiet: true });
    } catch {
      /* déjà arrêté */
    }
  };

  try {
    const mapping = docker(["port", containerName, "5432/tcp"]).split("\n")[0] ?? "";
    const port = mapping.slice(mapping.lastIndexOf(":") + 1);
    const url = `postgres://postgres:${password}@127.0.0.1:${port}/postgres`;

    // Pendant l'initialisation, l'image n'écoute pas en TCP : on attend la vraie instance.
    const deadline = Date.now() + 60_000;
    for (;;) {
      const client = new pg.Client({ connectionString: url });
      try {
        await client.connect();
        await client.query("select 1");
        await client.end();
        break;
      } catch (err) {
        await client.end().catch(() => {});
        if (Date.now() > deadline) throw err;
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    return { url, stop };
  } catch (err) {
    stop();
    throw err;
  }
}

export function migrationFiles(): string[] {
  const dir = join(SUPABASE_DIR, "migrations");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => join(dir, f));
}

export async function applyFile(client: pg.Client, file: string): Promise<void> {
  try {
    await client.query(readFileSync(file, "utf8"));
  } catch (err) {
    const e = err as Error & { position?: string };
    throw new Error(`Échec de ${file} : ${e.message}${e.position ? ` (position ${e.position})` : ""}`);
  }
}

/** Amorçage « façon Supabase » puis migrations dans l'ordre. */
export async function applyMigrations(client: pg.Client): Promise<string[]> {
  await applyFile(client, join(SUPABASE_DIR, "local", "bootstrap.sql"));
  const files = migrationFiles();
  for (const f of files) await applyFile(client, f);
  return files;
}

export const SEED_FILE = join(SUPABASE_DIR, "seed.sql");
