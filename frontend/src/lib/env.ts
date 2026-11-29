/**
 * Configuration. Les NEXT_PUBLIC_* doivent être lues en toutes lettres pour que Next.js
 * les injecte dans le bundle navigateur.
 */
export const publicSupabaseConfig = (() => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
})();

/** Mode démo : pas de clés Supabase publiques, données en mémoire. */
export const isDemoMode = publicSupabaseConfig === null;

export const accessibilityContact = process.env.NEXT_PUBLIC_ACCESSIBILITY_CONTACT || "accessibilite@example.org";
