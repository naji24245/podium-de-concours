/**
 * Client service_role — SERVEUR UNIQUEMENT. « server-only » fait échouer le build si ce
 * module est importé par un composant client : la clé ne peut pas finir dans le navigateur.
 */
import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { PodiumClient } from "./public";

let client: PodiumClient | undefined;

export function getServiceClient(): PodiumClient | null {
  if (client) return client;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
