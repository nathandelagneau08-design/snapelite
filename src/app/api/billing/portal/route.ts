import { NextResponse } from "next/server";
import { getStripe, getStripeCustomerId } from "@/lib/stripe";
import { SITE_URL } from "@/lib/site";
import { getVerifiedUser } from "@/lib/supabase/server";

/** Ouvre le portail client Stripe : changer d'offre, annuler, moyens de paiement, factures. */
export async function POST() {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Ta session a expiré. Reconnecte-toi." }, { status: 401 });

  const stripe = getStripe();
  const customer = await getStripeCustomerId(user.id);
  if (!stripe || !customer) return NextResponse.json({ error: "Aucun abonnement à gérer." }, { status: 404 });

  try {
    const session = await stripe.billingPortal.sessions.create({ customer, return_url: `${SITE_URL}/studio` });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Stripe portail :", err);
    return NextResponse.json({ error: "Le portail d'abonnement n'est pas disponible pour l'instant." }, { status: 502 });
  }
}
