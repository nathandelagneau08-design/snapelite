import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isProtectedPath, supabaseConfig } from "@/lib/supabase/config";

/**
 * Rafraîchit la session Supabase à chaque navigation et protège le studio.
 * La route /api/edit vérifie aussi l'utilisateur elle-même : le proxy n'est pas la seule barrière.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const cfg = supabaseConfig();

  if (!cfg) {
    // Supabase pas encore configuré : le studio reste fermé (la page de connexion explique quoi faire).
    return isProtectedPath(path) ? redirect(request, "/connexion") : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtectedPath(path)) return redirect(request, "/connexion", { suite: path });
  if (user && path === "/connexion") return redirect(request, "/studio");
  return response;
}

function redirect(request: NextRequest, pathname: string, params: Record<string, string> = {}) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/|auth/|gallery/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
