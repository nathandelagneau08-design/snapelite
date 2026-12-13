import { NextResponse } from "next/server";
import { getBillingStatus, getGenerationFilename } from "@/lib/billing";
import { readOutputImage } from "@/lib/outputs";
import { readGenerationImage } from "@/lib/storage";
import { getVerifiedUser } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Image complète d'une de ses générations : réservée aux abonnés actifs. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Ta session a expiré. Reconnecte-toi." }, { status: 401 });
  if (!UUID.test(id)) return NextResponse.json({ error: "Introuvable." }, { status: 404 });

  const billing = await getBillingStatus(user.id);
  if (!billing.subscribed) {
    return NextResponse.json({ error: "Un abonnement est nécessaire pour télécharger la photo.", paywall: true }, { status: 402 });
  }

  const filename = await getGenerationFilename(user.id, id);
  // Les chemins `utilisateur/fichier.jpg` sont dans Storage ; un nom simple est une ancienne image locale.
  const file = !filename ? null : filename.includes("/") ? await readGenerationImage(filename) : await readOutputImage(filename);
  if (!file) return NextResponse.json({ error: "Introuvable." }, { status: 404 });

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      "Content-Disposition": `attachment; filename="snapelite-${id.slice(0, 8)}.jpg"`,
      "Cache-Control": "private, no-store",
    },
  });
}
