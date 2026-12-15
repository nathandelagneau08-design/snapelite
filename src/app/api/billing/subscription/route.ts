import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getBillingStatus } from "@/lib/billing";
import { getStripe } from "@/lib/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { getVerifiedUser } from "@/lib/supabase/server";

/** Identifiant de l'abonnement Stripe de l'utilisateur (lu côté serveur : jamais fourni par le navigateur). */
async function subscriptionIdOf(userId: string): Promise<string | null> {
  const admin = createSupabaseAdmin();
  if (!admin) return null;
  const { data } = await admin.from("profiles").select("stripe_subscription_id").eq("id", userId).maybeSingle();
  return data?.stripe_subscription_id ?? null;
}

async function describe(stripe: Stripe, userId: string, subscriptionId: string) {
  const [sub, status] = await Promise.all([
    stripe.subscriptions.retrieve(subscriptionId, { expand: ["default_payment_method"] }),
    getBillingStatus(userId),
  ]);
  const item = sub.items.data[0];
  const pm = sub.default_payment_method && typeof sub.default_payment_method !== "string" ? sub.default_payment_method : null;
  return {
    subscribed: status.subscribed,
    plan: status.plan,
    quota: status.quota,
    used: status.used,
    periodEnd: item ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at !== null,
    card: pm?.card ? { brand: pm.card.brand, last4: pm.card.last4 } : null,
  };
}

/** Détails de l'abonnement affichés dans « Mon abonnement ». */
export async function GET() {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  const stripe = getStripe();
  const id = await subscriptionIdOf(user.id);
  if (!stripe || !id) return NextResponse.json({ subscribed: false });
  try {
    return NextResponse.json(await describe(stripe, user.id, id));
  } catch (err) {
    console.error("Abonnement :", err);
    return NextResponse.json({ error: "Impossible de lire ton abonnement pour l'instant." }, { status: 502 });
  }
}

/** Annule l'abonnement à la fin de la période payée, ou le reprend. */
export async function POST(req: NextRequest) {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Ta session a expiré. Reconnecte-toi." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "cancel" && body.action !== "resume") {
    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  }

  const stripe = getStripe();
  const id = await subscriptionIdOf(user.id);
  if (!stripe || !id) return NextResponse.json({ error: "Aucun abonnement à gérer." }, { status: 404 });

  try {
    await stripe.subscriptions.update(id, { cancel_at_period_end: body.action === "cancel" });
    return NextResponse.json(await describe(stripe, user.id, id));
  } catch (err) {
    console.error("Abonnement (changement) :", err);
    return NextResponse.json({ error: "Le changement n'a pas pu être enregistré. Réessaie dans un instant." }, { status: 502 });
  }
}
