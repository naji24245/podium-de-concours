/** Client Supabase public (clé anon) : lectures et temps réel. Il ne peut rien écrire (RLS). */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { publicSupabaseConfig } from "@/lib/env";

export type PodiumClient = SupabaseClient<Database>;

let client: PodiumClient | undefined;

export function getPublicClient(): PodiumClient {
  if (client) return client;
  if (!publicSupabaseConfig) throw new Error("Clés Supabase publiques absentes : l'application est en mode démo.");
  client = createClient<Database>(publicSupabaseConfig.url, publicSupabaseConfig.anonKey, {
    auth: { persistSession: false },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return client;
}
