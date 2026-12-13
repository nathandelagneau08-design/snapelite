import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/supabase/config";

/** Retour d'un lien e-mail (confirmation de compte ou mot de passe oublié) : échange le code contre une session, puis redirige. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("suite"));

  if (code) {
    const supabase = await createSupabaseServer();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  const failed = new URL("/connexion", url.origin);
  failed.searchParams.set("erreur", url.searchParams.get("error_description") ?? "La connexion n'a pas abouti.");
  return NextResponse.redirect(failed);
}
