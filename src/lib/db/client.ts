/**
 * Client Supabase « public » (clé anon) : lectures et temps réel, utilisable côté navigateur
 * comme côté serveur. Ne peut rien écrire : la RLS et les privilèges l'interdisent.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export type PodiumClient = SupabaseClient<Database>;

let browserClient: PodiumClient | undefined;

export function getPublicClient(): PodiumClient {
  if (browserClient) return browserClient;
  // Accès littéral obligatoire : Next.js n'injecte que les NEXT_PUBLIC_* écrits en toutes lettres.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY doivent être définies (.env.local).");
  }
  browserClient = createClient<Database>(url, anonKey, {
    auth: { persistSession: false },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return browserClient;
}
