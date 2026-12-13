import { NextRequest, NextResponse } from "next/server";
import { getBillingStatus } from "@/lib/billing";
import { planById } from "@/lib/plans";
import { getStripe, getStripeCustomerId, priceIdFor } from "@/lib/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Crée la page de paiement Stripe d'un abonnement et renvoie son adresse. */
export async function POST(req: NextRequest) {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Ta session a expiré. Reconnecte-toi." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const plan = planById(body?.plan);
  if (!plan) return NextResponse.json({ error: "Offre inconnue." }, { status: 400 });

  if (body?.terms !== true) {
    return NextResponse.json({ error: "Tu dois accepter les conditions de vente pour continuer." }, { status: 400 });
  }

  const stripe = getStripe();
  const price = priceIdFor(plan.id);
  if (!stripe || !price) {
    return NextResponse.json({ error: "Le paiement n'est pas configuré (clés Stripe manquantes)." }, { status: 500 });
  }

  // Un abonné actif change d'offre depuis le portail client, pas en payant une deuxième fois.
  // Un abonné peut passer d'Essentiel à Pro : il paie Pro via la caisse, puis l'ancien abonnement est arrêté
  // (au prorata) par le webhook une fois le paiement réussi. Aucun changement n'est fait sans paiement.
  const status = await getBillingStatus(user.id);
  let replaces: string | null = null;
  if (status.subscribed) {
    if (!(status.plan === "basic" && plan.id === "pro")) {
      return NextResponse.json({ error: "Tu as déjà cette offre ou une offre supérieure. Gère-la depuis le menu de ton compte." }, { status: 409 });
    }
    const admin = createSupabaseAdmin();
    const { data } = await admin!.from("profiles").select("stripe_subscription_id").eq("id", user.id).maybeSingle();
    replaces = data?.stripe_subscription_id ?? null;
  }

  const origin = SITE_URL;
  const generationId = typeof body?.generationId === "string" && UUID.test(body.generationId) ? body.generationId : null;
  // Trace de l'acceptation des CGV et de la demande d'exécution immédiate (preuve en cas de litige).
  const metadata = {
    user_id: user.id,
    plan: plan.id,
    terms_accepted_at: new Date().toISOString(),
    ...(replaces ? { replaces_subscription: replaces } : {}),
  };
  const subscriptionMetadata = { user_id: user.id, plan: plan.id, terms_accepted_at: metadata.terms_accepted_at };
  const customer = await getStripeCustomerId(user.id);

  try {
    // Paiement intégré au site si la clé publique Stripe est configurée, sinon page Stripe hébergée.
    const embedded = !!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    const returnUrl = `${origin}/studio?paiement=ok${generationId ? `&photo=${generationId}` : ""}`;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      ...(customer ? { customer } : { customer_email: user.email ?? undefined }),
      client_reference_id: user.id,
      metadata,
      subscription_data: { metadata: subscriptionMetadata },
      allow_promotion_codes: true,
      ...(embedded
        ? { ui_mode: "embedded_page" as const, return_url: returnUrl, redirect_on_completion: "if_required" as const }
        : { success_url: returnUrl, cancel_url: `${origin}/studio?paiement=annule` }),
    });
    return NextResponse.json(embedded ? { clientSecret: session.client_secret } : { url: session.url });
  } catch (err) {
    console.error("Stripe checkout :", err);
    return NextResponse.json({ error: "Impossible d'ouvrir la page de paiement. Réessaie dans un instant." }, { status: 502 });
  }
}
