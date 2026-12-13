"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { safeNextPath, supabaseConfig } from "@/lib/supabase/config";
import { Button, GitHubMark } from "./ui/Button";

/** Bouton « Continuer avec GitHub » et messages d'état de la connexion. */
export function SignIn() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const configured = supabaseConfig() !== null;

  useEffect(() => {
    const message = new URLSearchParams(window.location.search).get("erreur");
    if (!message) return;
    const raf = requestAnimationFrame(() => setError(message));
    return () => cancelAnimationFrame(raf);
  }, []);

  async function signIn() {
    const supabase = createSupabaseBrowser();
    if (!supabase) return;
    setPending(true);
    setError(null);
    const next = safeNextPath(new URLSearchParams(window.location.search).get("suite"));
    const redirectTo = `${window.location.origin}/auth/callback?suite=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOAuth({ provider: "github", options: { redirectTo } });
    if (error) {
      setError(error.message);
      setPending(false);
    }
  }

  return (
    <div>
      <Button size="lg" onClick={signIn} disabled={!configured || pending} className="w-full">
        <GitHubMark />
        {pending ? "Redirection vers GitHub…" : "Continuer avec GitHub"}
      </Button>

      {!configured && (
        <p className="mt-4 rounded-[12px] bg-canvas-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
          La connexion n&apos;est pas encore configurée. Renseigne <code className="text-ink">NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
          <code className="text-ink">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> dans <code className="text-ink">.env.local</code>, puis
          relance le serveur.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 flex gap-2 text-[13px] leading-snug text-danger">
          <span aria-hidden className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
          {error}
        </p>
      )}
    </div>
  );
}
