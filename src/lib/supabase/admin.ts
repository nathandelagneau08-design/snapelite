import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client Supabase avec la clé SECRÈTE : contourne les règles de sécurité de la base.
 * Réservé au serveur (import "server-only" : le build échoue si un composant client l'importe).
 * Ne jamais préfixer cette variable par NEXT_PUBLIC_.
 */
export function createSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
