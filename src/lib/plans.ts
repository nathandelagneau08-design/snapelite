/** Offres et réglages de facturation. Modifie les prix ici (ils doivent aussi exister dans Stripe). */

export type PlanId = "basic" | "pro";

export interface Plan {
  id: PlanId;
  name: string;
  price: string;
  perMonth: number;
  quota: number;
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  { id: "basic", name: "Essentiel", price: "4,99 €", perMonth: 4.99, quota: 10 },
  { id: "pro", name: "Pro", price: "14,99 €", perMonth: 14.99, quota: 40, highlight: true },
];

export function planById(id: unknown): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

/** Essais gratuits par compte. 0 = aucun : sans abonnement, aucune génération n'est lancée (et rien n'est facturé par Gemini). */
export const FREE_PREVIEWS = 0;

/** Côté le plus long de l'aperçu gratuit, en pixels. */
export const PREVIEW_LONG_EDGE = 900;

/** État d'abonnement tel qu'affiché dans l'interface. */
export interface BillingStatus {
  subscribed: boolean;
  plan: PlanId | null;
  quota: number;
  used: number;
  previewsLeft: number;
}

/** Évènement navigateur : le studio annonce le nouvel état, l'en-tête l'affiche. */
export const BILLING_EVENT = "snapelite:billing";

/** Évènement navigateur : le menu du compte demande au studio d'ouvrir le paywall (changer d'offre). */
export const OPEN_PAYWALL_EVENT = "snapelite:open-paywall";
