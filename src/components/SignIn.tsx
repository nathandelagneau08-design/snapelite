"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { safeNextPath, supabaseConfig } from "@/lib/supabase/config";
import { Button } from "./ui/Button";
import { OtpInput } from "./ui/OtpInput";
import { SegmentedControl } from "./ui/SegmentedControl";

type Mode = "connexion" | "inscription" | "oubli" | "code";

const MIN_PASSWORD = 6;
const CODE_LENGTH = 6;
/** Délai avant de pouvoir redemander un code (Supabase limite les envois rapprochés). */
const RESEND_SECONDS = 60;

/** Messages d'erreur Supabase, traduits et sans jargon. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Confirme d'abord ton adresse e-mail avec le code reçu dans ta boîte mail.";
  if (m.includes("expired") || (m.includes("token") && m.includes("invalid"))) {
    return "Ce code est incorrect ou a expiré. Vérifie les chiffres, ou demande un nouveau code.";
  }
  if (m.includes("already registered") || m.includes("already been registered")) return "Un compte existe déjà avec cet e-mail. Connecte-toi.";
  if (m.includes("rate limit") || m.includes("too many")) return "Trop de tentatives. Patiente quelques minutes avant de réessayer.";
  if (m.includes("password") && m.includes("characters")) return `Le mot de passe doit faire au moins ${MIN_PASSWORD} caractères.`;
  if (m.includes("weak") || m.includes("pwned")) return "Ce mot de passe est trop facile à deviner. Choisis-en un autre.";
  if (m.includes("invalid") && m.includes("email")) return "Cette adresse e-mail n'est pas valide.";
  return message;
}

const inputClass =
  "block h-12 w-full rounded-[14px] bg-surface px-4 text-[15px] text-ink shadow-[0_0_0_1px_var(--color-line)] transition-shadow placeholder:text-faint focus:shadow-[0_0_0_2px_var(--color-violet)] focus:outline-none";

/** Connexion, création de compte et mot de passe oublié par e-mail. */
export function SignIn() {
  const [mode, setMode] = useState<Mode>("connexion");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const configured = supabaseConfig() !== null;

  useEffect(() => {
    const message = new URLSearchParams(window.location.search).get("erreur");
    if (!message) return;
    const raf = requestAnimationFrame(() => setError(message));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setInfo(null);
    setCode("");
  }

  function nextPath() {
    return safeNextPath(new URLSearchParams(window.location.search).get("suite"));
  }

  /** Vérifie le code à 6 chiffres reçu par e-mail : le compte est alors confirmé et la session ouverte. */
  async function verify(token: string) {
    if (pending) return;
    const supabase = createSupabaseBrowser();
    if (!supabase) return;
    setPending(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: "signup" });
    if (error) {
      setError(friendly(error.message));
      setCode("");
      setPending(false);
      // Les cases étaient désactivées pendant la vérification : on remet le curseur sur la première.
      setTimeout(() => document.querySelector<HTMLInputElement>('[aria-label^="Chiffre 1 "]')?.focus(), 60);
      return;
    }
    window.location.assign(nextPath());
  }

  async function resend() {
    if (pending || cooldown > 0) return;
    const supabase = createSupabaseBrowser();
    if (!supabase) return;
    setPending(true);
    setError(null);
    setInfo(null);
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    setPending(false);
    if (error) return setError(friendly(error.message));
    setCode("");
    setCooldown(RESEND_SECONDS);
    setInfo("Nouveau code envoyé. Utilise le plus récent.");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    const supabase = createSupabaseBrowser();
    if (!supabase) return;

    const cleanEmail = email.trim();
    if (!cleanEmail) return setError("Saisis ton adresse e-mail.");
    if (mode !== "oubli" && password.length < (mode === "inscription" ? MIN_PASSWORD : 1)) {
      return setError(
        mode === "inscription" ? `Choisis un mot de passe d'au moins ${MIN_PASSWORD} caractères.` : "Saisis ton mot de passe.",
      );
    }

    setPending(true);
    setError(null);
    setInfo(null);
    const next = safeNextPath(new URLSearchParams(window.location.search).get("suite"));
    const callback = (to: string) => `${window.location.origin}/auth/callback?suite=${encodeURIComponent(to)}`;

    try {
      if (mode === "connexion") {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) {
          // Compte créé mais jamais confirmé : on renvoie un code et on ouvre l'écran de saisie.
          if (error.message.toLowerCase().includes("email not confirmed")) {
            await supabase.auth.resend({ type: "signup", email: cleanEmail });
            setCooldown(RESEND_SECONDS);
            setMode("code");
            setInfo("Ton compte n'est pas encore confirmé. On vient de t'envoyer un nouveau code.");
            setPending(false);
            return;
          }
          throw error;
        }
        window.location.assign(next);
        return;
      }

      if (mode === "inscription") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: callback(next) },
        });
        if (error) throw error;
        // Supabase ne signale pas l'erreur si l'e-mail existe déjà (protection contre l'énumération) : identities est alors vide.
        if (data.user && data.user.identities?.length === 0) {
          setError("Un compte existe déjà avec cet e-mail. Connecte-toi, ou utilise « Mot de passe oublié ».");
        } else if (data.session) {
          window.location.assign(next);
          return;
        } else {
          setCooldown(RESEND_SECONDS);
          setMode("code");
        }
      }

      if (mode === "oubli") {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: callback("/reinitialiser") });
        if (error) throw error;
        setInfo("Si un compte existe avec cette adresse, un e-mail de réinitialisation vient d'être envoyé. Pense à regarder tes spams.");
      }
    } catch (err) {
      setError(friendly(err instanceof Error ? err.message : String(err)));
    }
    setPending(false);
  }

  const submitLabel = {
    connexion: pending ? "Connexion…" : "Se connecter",
    inscription: pending ? "Création du compte…" : "Créer mon compte",
    oubli: pending ? "Envoi…" : "Envoyer le lien",
    code: pending ? "Vérification…" : "Valider le code",
  }[mode];

  if (mode === "code") {
    const complete = code.length === CODE_LENGTH;
    return (
      <div className="animate-rise">
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
          <span aria-hidden className="absolute inset-0 rounded-full bg-violet/30 blur-xl" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-raised shadow-[0_0_0_1px_var(--color-line-strong)]">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden className="text-ink">
              <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.6" />
              <path d="M4 7.5l8 5.5 8-5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>

        <h2 className="mt-6 text-center text-[22px] font-medium tracking-[-0.03em] text-ink">Vérifie ta boîte mail</h2>
        <p className="mt-2 text-center text-[14px] leading-relaxed text-muted">
          On t&apos;a envoyé un code à {CODE_LENGTH} chiffres à<br />
          <span className="font-medium text-ink">{email.trim()}</span>
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (complete) void verify(code);
          }}
          className="mt-8"
        >
          <OtpInput
            value={code}
            onChange={setCode}
            onComplete={(v) => void verify(v)}
            length={CODE_LENGTH}
            disabled={pending}
            invalid={Boolean(error)}
            autoFocus
          />
          <Button type="submit" size="lg" variant="cta" disabled={!complete || pending} className="mt-7 w-full">
            {submitLabel}
          </Button>
        </form>

        {info && (
          <p role="status" className="mt-4 rounded-[14px] bg-violet/15 px-4 py-3 text-center text-[13px] leading-relaxed text-ink ring-1 ring-violet/40">
            {info}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 flex justify-center gap-2 text-center text-[13px] leading-snug text-danger">
            <span aria-hidden className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
            {error}
          </p>
        )}

        <div className="mt-6 space-y-2 text-center text-[13px] text-muted">
          <p>
            Rien reçu ? Regarde dans tes spams, puis{" "}
            <button
              type="button"
              onClick={() => void resend()}
              disabled={pending || cooldown > 0}
              className="underline underline-offset-4 transition-colors hover:text-ink disabled:no-underline disabled:opacity-60"
            >
              {cooldown > 0 ? `renvoyer le code (${cooldown} s)` : "renvoyer le code"}
            </button>
            .
          </p>
          <p className="text-[12px] text-faint">Le code est valable 1 heure.</p>
          <button type="button" onClick={() => switchMode("inscription")} className="text-[12px] underline underline-offset-4 transition-colors hover:text-ink">
            ← Changer d&apos;adresse e-mail
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {mode !== "oubli" && (
        <SegmentedControl
          label="Connexion ou inscription"
          value={mode}
          onChange={switchMode}
          className="mb-6 w-full"
          options={[
            { value: "connexion", label: "Connexion" },
            { value: "inscription", label: "Créer un compte" },
          ]}
        />
      )}

      <form onSubmit={submit} noValidate className="space-y-3">
        <label className="block">
          <span className="sr-only">Adresse e-mail</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="Adresse e-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!configured}
            className={inputClass}
          />
        </label>

        {mode !== "oubli" && (
          <label className="relative block">
            <span className="sr-only">Mot de passe</span>
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete={mode === "inscription" ? "new-password" : "current-password"}
              placeholder={mode === "inscription" ? `Mot de passe (${MIN_PASSWORD} caractères minimum)` : "Mot de passe"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={!configured}
              className={`${inputClass} pr-24`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:text-ink"
            >
              {showPassword ? "Masquer" : "Afficher"}
            </button>
          </label>
        )}

        <Button type="submit" size="lg" variant="cta" disabled={!configured || pending} className="mt-2 w-full">
          {submitLabel}
        </Button>
      </form>

      <div className="mt-5 text-center text-[13px] text-muted">
        {mode === "connexion" && (
          <button type="button" onClick={() => switchMode("oubli")} className="underline underline-offset-4 transition-colors hover:text-ink">
            Mot de passe oublié ?
          </button>
        )}
        {mode === "oubli" && (
          <button type="button" onClick={() => switchMode("connexion")} className="underline underline-offset-4 transition-colors hover:text-ink">
            ← Retour à la connexion
          </button>
        )}
        {mode === "inscription" && (
          <p className="text-[12px] leading-relaxed text-faint">
            En créant un compte, tu acceptes les{" "}
            <a href="/cgv" className="underline underline-offset-4 hover:text-ink">
              conditions de vente
            </a>{" "}
            et la{" "}
            <a href="/confidentialite" className="underline underline-offset-4 hover:text-ink">
              politique de confidentialité
            </a>
            .
          </p>
        )}
      </div>

      {!configured && (
        <p className="mt-4 rounded-[12px] bg-canvas-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
          La connexion n&apos;est pas encore configurée. Renseigne <code className="text-ink">NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
          <code className="text-ink">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, puis relance le serveur.
        </p>
      )}

      {info && (
        <p role="status" className="mt-4 rounded-[14px] bg-violet/15 px-4 py-3 text-[13px] leading-relaxed text-ink ring-1 ring-violet/40">
          {info}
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
