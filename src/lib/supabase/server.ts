import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

/** Client Supabase côté serveur (Route Handlers). Un nouveau client par requête. */
export async function createSupabaseServer() {
  const cfg = supabaseConfig();
  if (!cfg) return null;
  const store = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Appelé hors d'un contexte qui peut écrire des cookies : proxy.ts rafraîchit la session.
        }
      },
    },
  });
}

/** Utilisateur authentifié (vérifié auprès de Supabase), ou null. */
export async function getVerifiedUser(): Promise<User | null> {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}
