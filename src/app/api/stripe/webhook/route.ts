import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe, syncSubscription } from "@/lib/stripe";

/**
 * Stripe appelle cette adresse à chaque évènement d'abonnement. La signature est vérifiée :
 * sans elle, n'importe qui pourrait s'offrir un abonnement en envoyant un faux évènement.
 */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!stripe || !secret) return NextResponse.json({ error: "Webhook non configuré." }, { status: 500 });
  if (!signature) return NextResponse.json({ error: "Signature manquante." }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode === "subscription" && session.subscription) {
          const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
          await syncSubscription(await stripe.subscriptions.retrieve(id), true);
          // Passage Essentiel → Pro : le nouvel abonnement est payé, on arrête l'ancien (remboursement au prorata).
          const old = session.metadata?.replaces_subscription;
          if (old && old !== id) {
            try {
              await stripe.subscriptions.cancel(old, { prorate: true, invoice_now: false });
            } catch (err) {
              console.error("Arrêt de l'ancien abonnement :", err);
            }
          }
        }
        break;
      }
      case "invoice.paid": {
        // Renouvellement mensuel : nouvelle période, compteur de retouches remis à zéro.
        const invoice = event.data.object;
        const ref = invoice.parent?.subscription_details?.subscription;
        if (ref && invoice.billing_reason === "subscription_cycle") {
          const id = typeof ref === "string" ? ref : ref.id;
          await syncSubscription(await stripe.subscriptions.retrieve(id), true);
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object, false);
        break;
    }
  } catch (err) {
    // Réponse en erreur : Stripe réessaiera plus tard.
    console.error(`Webhook ${event.type} :`, err);
    return NextResponse.json({ error: "Traitement impossible." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
