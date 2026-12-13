import { NextResponse } from "next/server";
import { getBillingStatus } from "@/lib/billing";
import { getVerifiedUser } from "@/lib/supabase/server";

/** Abonnement et essais restants de l'utilisateur connecté. */
export async function GET() {
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  return NextResponse.json(await getBillingStatus(user.id));
}
