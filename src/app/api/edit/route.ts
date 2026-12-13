import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { runEdit } from "@/lib/pipeline";
import { ProviderError } from "@/lib/providers/types";
import { UnreadablePhotoError } from "@/lib/image";
import { saveGenerationImage } from "@/lib/storage";
import { getVerifiedUser } from "@/lib/supabase/server";
import { beginGeneration, getBillingStatus, recordGeneration, refundGeneration, type GenerationMode } from "@/lib/billing";
/** Aperçu verrouillé : flou fait côté serveur, impossible à retirer dans le navigateur. */
const LOCKED_LONG_EDGE = 720;
const LOCKED_BLUR = 20;

/** Une génération dure ~1 min : on le dit à l'hébergeur pour qu'il ne coupe pas la requête. */
export const maxDuration = 180;

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_REFERENCE_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_LENGTH = 500;

export async function POST(req: NextRequest) {
  // Chaque génération coûte de l'argent : seul un utilisateur connecté peut en lancer une.
  const user = await getVerifiedUser();
  if (!user) {
    return NextResponse.json({ error: "Ta session a expiré. Reconnecte-toi pour continuer." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const image = form.get("image");
  const request = String(form.get("request") ?? "").trim();

  if (!(image instanceof File) || image.size === 0) {
    return NextResponse.json({ error: "Ajoute d'abord ta photo." }, { status: 400 });
  }
  if (image.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "Photo trop lourde (25 Mo maximum)." }, { status: 400 });
  }
  const reference = form.get("reference");
  const hasReference = reference instanceof File && reference.size > 0;
  if (hasReference && (reference.size > MAX_REFERENCE_BYTES || !reference.type.startsWith("image/"))) {
    return NextResponse.json({ error: "La photo de référence doit être une image de 10 Mo maximum." }, { status: 400 });
  }
  if (!request) {
    return NextResponse.json({ error: "Écris ce que tu veux changer." }, { status: 400 });
  }
  if (request.length > MAX_REQUEST_LENGTH) {
    return NextResponse.json({ error: "Demande trop longue (500 caractères max)." }, { status: 400 });
  }

  // On réserve la retouche avant de générer (pas de double clic gratuit) et on la rend si la génération échoue.
  let mode: GenerationMode;
  try {
    mode = await beginGeneration(user.id);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Facturation indisponible." }, { status: 500 });
  }
  if (mode === "paywall") {
    return NextResponse.json(
      { error: "Un abonnement est nécessaire pour générer des photos. Choisis une offre pour continuer.", paywall: true },
      { status: 402 },
    );
  }
  if (mode === "quota") {
    return NextResponse.json(
      { error: "Tu as utilisé toutes les retouches de ce mois. Passe à l'offre supérieure ou attends le renouvellement.", quota: true },
      { status: 402 },
    );
  }

  try {
    const result = await runEdit(Buffer.from(await image.arrayBuffer()), request, {
      reference: hasReference ? Buffer.from(await reference.arrayBuffer()) : undefined,
    });
    const filename = await saveGenerationImage(user.id, result.jpeg);
    const generationId = await recordGeneration(user.id, filename, request);

    // Abonné : image complète. Sinon : aperçu basse résolution, la version complète reste sur le serveur.
    const locked = mode !== "paid";
    const out = locked
      ? await sharp(result.jpeg)
          .resize({ width: LOCKED_LONG_EDGE, height: LOCKED_LONG_EDGE, fit: "inside", withoutEnlargement: true })
          .blur(LOCKED_BLUR)
          .modulate({ brightness: 0.92 })
          .jpeg({ quality: 70 })
          .toBuffer()
      : result.jpeg;

    return NextResponse.json({
      image: `data:image/jpeg;base64,${out.toString("base64")}`,
      width: result.width,
      height: result.height,
      locked,
      generationId,
      billing: await getBillingStatus(user.id),
    });
  } catch (err) {
    await refundGeneration(user.id, mode);
    const billing = await getBillingStatus(user.id);
    if (err instanceof UnreadablePhotoError) {
      return NextResponse.json({ error: err.message, billing }, { status: 400 });
    }
    if (err instanceof ProviderError) {
      const status =
        err.code === "timeout" ? 504 : err.code === "provider_refused" ? 422 : err.code === "missing_api_key" ? 500 : 502;
      const message =
        err.code === "provider_refused"
          ? "Le modèle n'a pas pu réaliser cette retouche. Reformule ta demande ou essaie une autre photo."
          : err.code === "timeout"
            ? "La génération a pris trop de temps. Réessaie."
            : err.message;
      return NextResponse.json({ error: message, detail: err.message, billing }, { status });
    }
    return NextResponse.json({ error: `Erreur inattendue : ${String(err)}`, billing }, { status: 500 });
  }
}
