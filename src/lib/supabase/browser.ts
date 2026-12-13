import { createBrowserClient } from "@supabase/ssr";
import { supabaseConfig } from "./config";

/** Client Supabase côté navigateur (connexion, déconnexion, profil). */
export function createSupabaseBrowser() {
  const cfg = supabaseConfig();
  return cfg ? createBrowserClient(cfg.url, cfg.key) : null;
}
