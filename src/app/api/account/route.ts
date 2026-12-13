import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { deleteUserImages } from "@/lib/storage";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer, getVerifiedUser } from "@/lib/supabase/server";

/**
 * Suppression définitive du compte (droit à l'effacement) :
 * abonnement résilié, photos effacées, profil et historique supprimés, compte de connexion supprimé.
 * Les factures restent chez Stripe : la loi impose de les conserver.
 */
export async function DELETE(req: NextRequest) {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Ta session a expiré. Reconnecte-toi." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== true) return NextResponse.json({ error: "Confirmation manquante." }, { status: 400 });

  const admin = createSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "Service indisponible." }, { status: 500 });

  try {
    // 1. Résilier l'abonnement tout de suite pour ne plus jamais prélever.
    const { data: profile } = await admin.from("profiles").select("stripe_subscription_id").eq("id", user.id).maybeSingle();
    const stripe = getStripe();
    if (stripe && profile?.stripe_subscription_id) {
      await stripe.subscriptions.cancel(profile.stripe_subscription_id).catch((err) => {
        // Déjà résilié : on continue. Toute autre erreur arrête la suppression.
        if (err?.code !== "resource_missing") throw err;
      });
    }

    // 2. Effacer les photos, puis le compte (le profil et l'historique partent avec, en cascade).
    await deleteUserImages(user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("Suppression de compte :", err);
    return NextResponse.json({ error: "La suppression n'a pas pu aboutir. Réessaie, ou contacte le support." }, { status: 500 });
  }

  // Efface les cookies de session de ce navigateur.
  const supabase = await createSupabaseServer();
  await supabase?.auth.signOut().catch(() => {});
  return NextResponse.json({ deleted: true });
}
