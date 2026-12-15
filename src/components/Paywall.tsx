"use client";

import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { useEffect, useRef, useState } from "react";
import { PLANS, type Plan, type PlanId } from "@/lib/plans";
import { Button } from "./ui/Button";

interface Props {
  open: boolean;
  onClose: () => void;
  generationId?: string;
  /** "download" : l'utilisateur veut sa photo. "limit" : plus d'essai ou de retouche. "upgrade" : il veut changer d'offre. */
  reason: "download" | "limit" | "upgrade";
  /** Appelé quand le paiement intégré est terminé. */
  onPaid?: () => void;
}

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

/** Stripe.js n'est chargé que dans le navigateur, une seule fois, jamais pendant la génération de la page. */
let stripeJs: Promise<Stripe | null> | null = null;
function getStripeJs(): Promise<Stripe | null> | null {
  if (!PUBLISHABLE_KEY) return null;
  stripeJs ??= loadStripe(PUBLISHABLE_KEY);
  return stripeJs;
}

/** Paywall : choix de l'offre, puis paiement directement dans la fenêtre, sans quitter le site. */
export function Paywall({ open, onClose, generationId, reason, onPaid }: Props) {
  const [pending, setPending] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [current, setCurrent] = useState<PlanId | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true });
    // Charge Stripe.js dès l'ouverture : le paiement s'affiche ensuite beaucoup plus vite.
    void getStripeJs();
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  // Offre actuelle de l'utilisateur (un abonné sans retouche voit le paywall pour passer à l'offre supérieure).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/billing/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => !cancelled && setCurrent(s?.subscribed ? s.plan : null))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  async function choose(chosen: PlanId) {
    if (!accepted) {
      setError("Coche la case pour accepter les conditions avant de continuer.");
      return;
    }
    setPending(chosen);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: chosen, generationId, terms: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.clientSecret && PUBLISHABLE_KEY) {
        setPlan(chosen);
        setClientSecret(data.clientSecret);
        return;
      }
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      setError(data.error ?? "Le paiement n'a pas pu démarrer.");
    } catch {
      setError("Connexion impossible. Réessaie.");
    }
    setPending(null);
  }

  function back() {
    setClientSecret(null);
    setPending(null);
    setPlan(null);
  }

  const chosenPlan = PLANS.find((p) => p.id === plan);
  const stripePromise = clientSecret ? getStripeJs() : null;

  const subtitle = current
    ? reason === "upgrade"
      ? "Ton offre actuelle est remplacée par Pro : 40 retouches par mois et un compteur remis à zéro."
      : "Tu as utilisé toutes tes retouches de ce mois. Passe à Pro : 40 retouches et un compteur remis à zéro."
    : reason === "download"
      ? "Ton résultat reste flouté sans abonnement. Avec une offre, tu récupères cette photo en pleine qualité, au format d'origine."
      : "Un abonnement te donne des retouches chaque mois, en pleine qualité et au format d'origine.";

  const chip = reason === "download" ? "Ta photo est prête" : reason === "upgrade" ? (current ? "Changer d'offre" : "Nos offres") : "Plus de retouche disponible";

  function cta(p: Plan, className: string, size: "md" | "lg") {
    const disabled = pending !== null || (current !== null && (p.id === current || current === "pro"));
    return (
      <Button size={size} variant={p.highlight ? "cta" : "secondary"} disabled={disabled} onClick={() => void choose(p.id)} className={className}>
        {pending === p.id ? "Un instant…" : p.id === current ? "Offre actuelle" : current ? `Passer à ${p.name}` : `Choisir ${p.name}`}
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="paywall-title">
      <button type="button" aria-label="Fermer" tabIndex={-1} onClick={onClose} className="absolute inset-0 animate-fade-in cursor-default bg-black/80 sm:bg-black/70 sm:backdrop-blur-md" />

      <div className="relative max-h-[92dvh] w-full max-w-[680px] animate-rise overflow-y-auto overscroll-contain rounded-t-[26px] bg-surface px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_40px_120px_-20px_rgba(124,92,255,0.45)] sm:animate-scale-in sm:rounded-[28px] sm:p-9">
        <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 hidden h-48 w-[80%] -translate-x-1/2 rounded-full bg-violet/35 blur-[80px] sm:block" />
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 sm:hidden" />

        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-ink sm:top-4 sm:right-4"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>

        {clientSecret && stripePromise ? (
          <div className="relative">
            <button type="button" onClick={back} className="text-[13px] text-muted transition-colors hover:text-ink">
              ← Changer d&apos;offre
            </button>
            <h2 id="paywall-title" className="mt-2 text-[22px] leading-[1.1] font-semibold tracking-[-0.04em] text-ink sm:mt-3 sm:text-[26px]">
              {chosenPlan ? `${chosenPlan.name} · ${chosenPlan.price} / mois` : "Paiement"}
            </h2>
            <div className="relative mt-4 min-h-[340px] overflow-hidden rounded-[16px] bg-white sm:mt-5 sm:rounded-[18px]">
              <p aria-hidden className="absolute inset-0 flex items-center justify-center text-[13px] text-neutral-400">
                Chargement du paiement sécurisé…
              </p>
              <div className="relative">
                <EmbeddedCheckoutProvider
                  stripe={stripePromise}
                  options={{
                    clientSecret,
                    onComplete: () => {
                      onPaid?.();
                    },
                  }}
                >
                  <EmbeddedCheckout />
                </EmbeddedCheckoutProvider>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1 text-[12px] text-ink-2 ring-1 ring-white/10">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden>
                <rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" strokeWidth="1.4" />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              {chip}
            </p>
            <h2 id="paywall-title" className="mt-3 text-[26px] leading-[1.02] font-semibold tracking-[-0.045em] text-ink sm:mt-4 sm:text-[clamp(1.75rem,4vw,2.25rem)]">
              {reason === "download" ? (
                <>
                  Débloque ta photo <span className="bg-gradient-to-r from-coral to-violet bg-clip-text text-transparent">en pleine qualité</span>.
                </>
              ) : current ? (
                "Passe à l'offre supérieure."
              ) : (
                "Choisis ton offre."
              )}
            </h2>
            <p className="mt-2 max-w-md text-[13px] leading-relaxed text-muted sm:mt-3 sm:text-[14px]">{subtitle}</p>

            <div className="mt-5 grid gap-2.5 sm:mt-7 sm:grid-cols-2 sm:gap-3">
              {PLANS.map((p) => (
                <div
                  key={p.id}
                  className={`relative rounded-[18px] p-4 sm:flex sm:flex-col sm:rounded-[20px] sm:p-5 ${
                    p.highlight ? "bg-gradient-to-b from-violet/30 to-violet/10 ring-1 ring-violet/60" : "bg-white/[0.04] ring-1 ring-white/10"
                  }`}
                >
                  {p.highlight && (
                    <span className="absolute -top-2.5 right-4 rounded-full bg-gradient-to-r from-coral to-violet px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Populaire
                    </span>
                  )}
                  <div className="flex items-center justify-between gap-3 sm:block">
                    <div>
                      <p className="text-[15px] font-medium text-ink">{p.name}</p>
                      <p className="mt-0.5 flex items-baseline gap-1 text-ink sm:mt-4">
                        <span className="text-[26px] leading-none font-semibold tracking-[-0.045em] sm:text-[36px]">{p.price}</span>
                        <span className="text-[12px] text-muted sm:text-[13px]">/ mois</span>
                      </p>
                    </div>
                    {cta(p, "shrink-0 sm:hidden", "md")}
                  </div>
                  <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-muted sm:mt-5 sm:block sm:space-y-2 sm:text-[13px]">
                    <li>{p.quota} retouches / mois</li>
                    <li>Format d&apos;origine</li>
                    <li>Sans engagement</li>
                  </ul>
                  {cta(p, "mt-6 hidden w-full sm:inline-flex", "lg")}
                </div>
              ))}
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-3 text-[12px] leading-snug text-muted sm:mt-6">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => {
                  setAccepted(e.target.checked);
                  setError(null);
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-violet)]"
              />
              <span>
                J&apos;accepte les{" "}
                <a href="/cgv" target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4">
                  conditions de vente
                </a>{" "}
                et je demande l&apos;exécution immédiate du service, en renonçant à mon droit de rétractation.
              </span>
            </label>

            {error && (
              <p role="alert" className="mt-3 flex gap-2 text-[13px] leading-snug text-danger">
                <span aria-hidden className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                {error}
              </p>
            )}
            <p className="mt-4 text-center text-[11.5px] text-faint sm:mt-5 sm:text-[12px]">Paiement sécurisé par Stripe. Les retouches non utilisées ne sont pas reportées.</p>
          </div>
        )}
      </div>
    </div>
  );
}
