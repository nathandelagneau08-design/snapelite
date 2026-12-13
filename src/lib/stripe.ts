import "server-only";
import Stripe from "stripe";
import { PLANS, planById, type Plan, type PlanId } from "./plans";
import { createSupabaseAdmin } from "./supabase/admin";

export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key) : null;
}

/** Identifiant du prix Stripe de chaque offre (variables d'environnement). */
export function priceIdFor(plan: PlanId): string | undefined {
  return plan === "basic" ? process.env.STRIPE_PRICE_BASIC : process.env.STRIPE_PRICE_PRO;
}

export function planForPriceId(priceId: string | undefined): Plan | undefined {
  return PLANS.find((p) => priceIdFor(p.id) === priceId);
}

/** Recopie l'état d'un abonnement Stripe dans la base. `resetUsage` remet le compteur mensuel à zéro. */
export async function syncSubscription(sub: Stripe.Subscription, resetUsage: boolean): Promise<void> {
  const admin = createSupabaseAdmin();
  if (!admin) throw new Error("SUPABASE_SECRET_KEY manquante.");

  const userId = sub.metadata?.user_id;
  if (!userId) throw new Error(`Abonnement ${sub.id} sans user_id.`);

  const item = sub.items.data[0];
  const plan = planForPriceId(item?.price.id) ?? planById(sub.metadata?.plan);
  const active = sub.status === "active" || sub.status === "trialing";
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  // Un ancien abonnement arrêté (remplacé par un autre) ne doit pas désactiver l'abonnement en cours.
  if (!active) {
    const { data: current } = await admin.from("profiles").select("stripe_subscription_id").eq("id", userId).maybeSingle();
    if (current?.stripe_subscription_id && current.stripe_subscription_id !== sub.id) return;
  }

  const { error } = await admin.rpc("set_subscription", {
    p_user: userId,
    p_plan: active && plan ? plan.id : null,
    p_quota: plan?.quota ?? 0,
    p_period_end: active && item ? new Date(item.current_period_end * 1000).toISOString() : null,
    p_customer: customer,
    p_subscription: sub.id,
    p_reset_usage: resetUsage,
  });
  if (error) throw new Error(`set_subscription : ${error.message}`);
}

/** Identifiant Stripe du client de l'utilisateur, s'il en a déjà un. */
export async function getStripeCustomerId(userId: string): Promise<string | null> {
  const admin = createSupabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from("profiles").select("stripe_customer_id").eq("id", userId).maybeSingle();
  return data?.stripe_customer_id ?? null;
}
