"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { Button, ButtonLink } from "./ui/Button";

const MIN_PASSWORD = 8;

/** Choix d'un nouveau mot de passe, après le clic sur le lien reçu par e-mail (la session est déjà ouverte par /auth/callback). */
export function ResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    if (!supabase) return;
    let cancelled = false;
    supabase.auth.getUser().then(({ data }) => {
      if (!cancelled) setReady(!!data.user);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (password.length < MIN_PASSWORD) return setError(`Choisis un mot de passe d'au moins ${MIN_PASSWORD} caractères.`);
    if (password !== confirm) return setError("Les deux mots de passe ne sont pas identiques.");
    const supabase = createSupabaseBrowser();
    if (!supabase) return;
    setPending(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(error.message.toLowerCase().includes("same") ? "Choisis un mot de passe différent de l'ancien." : error.message);
      setPending(false);
      return;
    }
    router.push("/studio");
    router.refresh();
  }

  if (ready === false) {
    return (
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-muted">Ce lien n&apos;est plus valide (il expire au bout d&apos;un moment, et ne marche qu&apos;une fois).</p>
        <ButtonLink href="/connexion" variant="cta" size="lg" className="w-full">
          Demander un nouveau lien
        </ButtonLink>
      </div>
    );
  }

  const input =
    "block h-12 w-full rounded-[14px] bg-surface px-4 text-[15px] text-ink shadow-[0_0_0_1px_var(--color-line)] placeholder:text-faint focus:shadow-[0_0_0_2px_var(--color-violet)] focus:outline-none";

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <input type="password" autoComplete="new-password" placeholder="Nouveau mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
      <input type="password" autoComplete="new-password" placeholder="Confirme le mot de passe" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
      <Button type="submit" size="lg" variant="cta" disabled={pending || ready === null} className="mt-2 w-full">
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
      {error && (
        <p role="alert" className="flex gap-2 pt-1 text-[13px] leading-snug text-danger">
          <span aria-hidden className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
          {error}
        </p>
      )}
    </form>
  );
}
