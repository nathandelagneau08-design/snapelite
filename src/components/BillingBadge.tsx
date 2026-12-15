"use client";

import { useEffect, useState } from "react";
import { BILLING_EVENT, OPEN_PAYWALL_EVENT, planById, type BillingStatus } from "@/lib/plans";

/** Retouches restantes (abonné) ou essais gratuits restants, mis à jour par le studio. */
export function BillingBadge() {
  const [status, setStatus] = useState<BillingStatus | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/billing/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && d && setStatus(d))
      .catch(() => {});
    const onChange = (e: Event) => setStatus((e as CustomEvent<BillingStatus>).detail);
    window.addEventListener(BILLING_EVENT, onChange);
    return () => {
      alive = false;
      window.removeEventListener(BILLING_EVENT, onChange);
    };
  }, []);

  if (!status) return <span className="h-8 w-28" aria-hidden />;

  const left = status.subscribed ? status.quota - status.used : status.previewsLeft;
  const label = status.subscribed
    ? `${planById(status.plan)?.name ?? "Abonné"} · ${left}/${status.quota} ce mois-ci`
    : left > 0
      ? `${left} ${left === 1 ? "essai gratuit" : "essais gratuits"}`
      : "Sans abonnement";

  const className = `inline-flex h-8 items-center rounded-full px-3.5 text-[13px] tabular-nums shadow-[inset_0_0_0_1px_var(--color-line-strong)] ${
    status.subscribed && left === 0 ? "text-danger" : "text-ink"
  }`;

  // Sans abonnement, le badge ouvre directement les offres.
  if (!status.subscribed) {
    return (
      <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_PAYWALL_EVENT))} className={`${className} transition-colors hover:bg-white/5`}>
        {label}
      </button>
    );
  }
  return <span className={className}>{label}</span>;
}
