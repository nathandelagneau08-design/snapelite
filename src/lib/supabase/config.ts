/**
 * Configuration publique Supabase. Ces deux valeurs sont faites pour être lues par le navigateur
 * (clé « publishable » / « anon ») : la sécurité repose sur l'authentification, pas sur leur secret.
 * Les références à process.env doivent rester littérales pour être injectées au build.
 */
export function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

/** Pages réservées aux utilisateurs connectés. */
export const PROTECTED_PATHS = ["/studio"];

export function isProtectedPath(pathname: string) {
  return PROTECTED_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** N'accepte qu'un chemin interne comme destination après connexion (évite les redirections ouvertes). */
export function safeNextPath(value: string | null | undefined, fallback = "/studio") {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}
