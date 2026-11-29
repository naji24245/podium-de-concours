/**
 * Client Supabase service_role — SERVEUR UNIQUEMENT.
 * L'import de "server-only" fait échouer le build si ce module est importé côté client,
 * ce qui empêche la clé service_role de finir dans le bundle navigateur.
 */
import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { PodiumClient } from "./client";

let serviceClient: PodiumClient | undefined;

export function getServiceClient(): PodiumClient {
  if (serviceClient) return serviceClient;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et SUPABASE_SERVICE_ROLE_KEY doivent être définies (.env.local).");
  }
  serviceClient = createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return serviceClient;
}
