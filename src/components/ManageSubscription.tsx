"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BILLING_EVENT, OPEN_PAYWALL_EVENT, planById, type PlanId } from "@/lib/plans";
import { Button } from "./ui/Button";

interface Details {
  subscribed: boolean;
  plan: PlanId | null;
  quota: number;
  used: number;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  card: { brand: string; last4: string } | null;
}

const BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", cartes_bancaires: "Carte Bancaire" };

const longDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—";

/** « Mon abonnement » : offre, retouches restantes, renouvellement, annulation. Tout se passe ici, sans quitter le site. */
/** Le contenu n'existe que fenêtre ouverte : chaque ouverture repart d'un état propre. */
export function ManageSubscription({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <ManageContent onClose={onClose} /> : null;
}

function ManageContent({ onClose }: { onClose: () => void }) {
  const [details, setDetails] = useState<Details | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true });

    let live = true;
    fetch("/api/billing/subscription")
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (!live) return;
        if (ok) setDetails(data);
        else setError(data?.error ?? "Impossible de lire ton abonnement pour l'instant.");
        setLoading(false);
      })
      .catch(() => {
        if (!live) return;
        setError("Connexion impossible. Réessaie.");
        setLoading(false);
      });

    return () => {
      live = false;
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  async function change(action: "cancel" | "resume") {
    setWorking(true);
    setError(null);
    const res = await fetch("/api/billing/subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setWorking(false);
    if (res?.ok) {
      setDetails(data);
      setConfirming(false);
      window.dispatchEvent(
        new CustomEvent(BILLING_EVENT, { detail: { subscribed: data.subscribed, plan: data.plan, quota: data.quota, used: data.used, previewsLeft: 0 } }),
      );
    } else {
      setError(data?.error ?? "Connexion impossible. Réessaie.");
    }
  }

  async function openStripe() {
    setError(null);
    const res = await fetch("/api/billing/portal", { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (data?.url) window.location.assign(data.url);
    else setError(data?.error ?? "Indisponible pour le moment.");
  }

  function upgrade() {
    onClose();
    window.dispatchEvent(new Event(OPEN_PAYWALL_EVENT));
  }

  const plan = planById(details?.plan);
  const left = details ? Math.max(details.quota - details.used, 0) : 0;
  const percent = details && details.quota > 0 ? Math.min(100, Math.round((details.used / details.quota) * 100)) : 0;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="manage-title">
      <button type="button" aria-label="Fermer" tabIndex={-1} onClick={onClose} className="absolute inset-0 animate-fade-in cursor-default bg-black/80 sm:bg-black/70 sm:backdrop-blur-md" />

      <div className="relative max-h-[92dvh] w-full max-w-[460px] animate-rise overflow-y-auto overscroll-contain rounded-t-[26px] bg-surface px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_40px_120px_-20px_rgba(124,92,255,0.45)] sm:animate-scale-in sm:rounded-[28px] sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 hidden h-48 w-[80%] -translate-x-1/2 rounded-full bg-violet/30 blur-[80px] sm:block" />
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

        <div className="relative">
          <h2 id="manage-title" className="text-[24px] leading-[1.05] font-semibold tracking-[-0.045em] text-ink sm:text-[28px]">
            Mon abonnement
          </h2>

          {loading ? (
            <div className="mt-6 space-y-3" aria-busy="true">
              <div className="h-28 animate-pulse rounded-[18px] bg-white/[0.05]" />
              <div className="h-14 animate-pulse rounded-[14px] bg-white/[0.04]" />
            </div>
          ) : !details?.subscribed ? (
            <div className="mt-5">
              <p className="text-[14px] leading-relaxed text-muted">Tu n&apos;as pas d&apos;abonnement actif pour l&apos;instant.</p>
              {error && <p role="alert" className="mt-3 text-[13px] text-danger">{error}</p>}
              <Button variant="cta" size="lg" onClick={upgrade} className="mt-5 w-full">
                Voir les offres
              </Button>
            </div>
          ) : (
            <>
              {/* Offre et retouches */}
              <div className="mt-5 rounded-[18px] bg-gradient-to-b from-violet/25 to-violet/5 p-4 ring-1 ring-violet/40 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] text-muted">Offre</p>
                    <p className="mt-0.5 text-[22px] leading-none font-semibold tracking-[-0.04em] text-ink">{plan?.name ?? "Abonné"}</p>
                  </div>
                  <span
                    className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${
                      details.cancelAtPeriodEnd ? "bg-amber-400/15 text-amber-200" : "bg-emerald-400/15 text-emerald-200"
                    }`}
                  >
                    <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${details.cancelAtPeriodEnd ? "bg-amber-300" : "bg-emerald-300"}`} />
                    {details.cancelAtPeriodEnd ? "Annulation prévue" : "Actif"}
                  </span>
                </div>

                <div className="mt-5">
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="text-muted">Retouches ce mois-ci</span>
                    <span className="tabular-nums text-ink">
                      {left} restante{left > 1 ? "s" : ""} <span className="text-faint">/ {details.quota}</span>
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-coral to-violet transition-[width] duration-500" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              </div>

              {/* Renouvellement et carte */}
              <dl className="mt-3 divide-y divide-white/[0.07] rounded-[16px] bg-white/[0.04] px-4 ring-1 ring-white/10 text-[13px]">
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">{details.cancelAtPeriodEnd ? "Fin de l'abonnement" : "Prochain prélèvement"}</dt>
                  <dd className="text-right text-ink">
                    {details.cancelAtPeriodEnd ? longDate(details.periodEnd) : `${plan?.price ?? ""} le ${longDate(details.periodEnd)}`}
                  </dd>
                </div>
                {details.card && (
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-muted">Moyen de paiement</dt>
                    <dd className="text-ink">
                      {BRANDS[details.card.brand] ?? "Carte"} •••• {details.card.last4}
                    </dd>
                  </div>
                )}
              </dl>

              {details.cancelAtPeriodEnd && (
                <p className="mt-3 rounded-[14px] bg-amber-400/10 px-4 py-3 text-[13px] leading-relaxed text-amber-100 ring-1 ring-amber-300/25">
                  Tu gardes tes retouches jusqu&apos;au {longDate(details.periodEnd)}. Aucun prélèvement ne sera fait ensuite.
                </p>
              )}

              {error && (
                <p role="alert" className="mt-3 flex gap-2 text-[13px] leading-snug text-danger">
                  <span aria-hidden className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                  {error}
                </p>
              )}

              {/* Actions */}
              {details.cancelAtPeriodEnd ? (
                <Button variant="cta" size="lg" disabled={working} onClick={() => void change("resume")} className="mt-5 w-full">
                  {working ? "Un instant…" : "Reprendre mon abonnement"}
                </Button>
              ) : confirming ? (
                <div className="mt-5 rounded-[16px] bg-white/[0.04] p-4 ring-1 ring-white/10">
                  <p className="text-[14px] leading-snug font-medium text-ink">Annuler ton abonnement ?</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                    Tu gardes tes retouches jusqu&apos;au {longDate(details.periodEnd)}, puis l&apos;abonnement s&apos;arrête, sans autre prélèvement. Tu peux le reprendre tant que cette date n&apos;est pas passée.
                  </p>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
                    <Button variant="secondary" size="md" disabled={working} onClick={() => void change("cancel")} className="w-full sm:flex-1">
                      {working ? "Un instant…" : "Confirmer l'annulation"}
                    </Button>
                    <Button variant="cta" size="md" disabled={working} onClick={() => setConfirming(false)} className="w-full sm:flex-1">
                      Garder mon abonnement
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-5 space-y-2">
                  {details.plan === "basic" && (
                    <Button variant="cta" size="lg" onClick={upgrade} className="w-full">
                      Passer à Pro · 40 retouches
                    </Button>
                  )}
                  <Button variant="secondary" size="lg" onClick={() => setConfirming(true)} className="w-full">
                    Annuler mon abonnement
                  </Button>
                </div>
              )}

              <button type="button" onClick={() => void openStripe()} className="mt-4 block w-full text-center text-[12px] text-faint underline underline-offset-4 transition-colors hover:text-ink">
                Modifier ma carte ou voir mes factures (page sécurisée Stripe)
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
