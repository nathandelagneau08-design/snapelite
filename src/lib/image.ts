import sharp from "sharp";

const SUPPORTED_RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"];

/** Taille max envoyée au modèle : au-delà, le coût en tokens augmente sans gain visible. */
const MODEL_INPUT_LONG_EDGE = 3072;

export interface PreparedPhoto {
  /** Photo d'origine, orientée selon l'EXIF, réencodée sans perte visible (sert de base à la réinjection). */
  original: Buffer;
  width: number;
  height: number;
  /** Version envoyée au modèle. */
  modelImageBase64: string;
  modelMimeType: string;
  aspectRatio: string;
}

export class UnreadablePhotoError extends Error {}

export async function preparePhoto(input: Buffer): Promise<PreparedPhoto> {
  let original: Buffer;
  let width: number;
  let height: number;
  try {
    const { data, info } = await sharp(input)
      .rotate()
      .toColourspace("srgb")
      .jpeg({ quality: 97, chromaSubsampling: "4:4:4" })
      .toBuffer({ resolveWithObject: true });
    original = data;
    width = info.width;
    height = info.height;
  } catch {
    throw new UnreadablePhotoError(
      "Impossible de lire cette photo. Si c'est un fichier HEIC, exporte-la en JPG (sur iPhone : Réglages → Appareil photo → Formats → « Le plus compatible »).",
    );
  }

  const model = await sharp(original)
    .resize(MODEL_INPUT_LONG_EDGE, MODEL_INPUT_LONG_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 92 })
    .toBuffer();

  return {
    original,
    width,
    height,
    modelImageBase64: model.toString("base64"),
    modelMimeType: "image/jpeg",
    aspectRatio: closestRatio(width / height),
  };
}

function closestRatio(ratio: number): string {
  let best = SUPPORTED_RATIOS[0];
  let bestDelta = Infinity;
  for (const r of SUPPORTED_RATIOS) {
    const [a, b] = r.split(":").map(Number);
    const delta = Math.abs(Math.log(ratio) - Math.log(a / b));
    if (delta < bestDelta) {
      bestDelta = delta;
      best = r;
    }
  }
  return best;
}

/** Photo de référence : orientée, réduite, et réencodée en JPEG pour le modèle. */
export async function prepareReference(input: Buffer): Promise<{ imageBase64: string; mimeType: string }> {
  try {
    const jpeg = await sharp(input)
      .rotate()
      .toColourspace("srgb")
      .resize(1536, 1536, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer();
    return { imageBase64: jpeg.toString("base64"), mimeType: "image/jpeg" };
  } catch {
    throw new UnreadablePhotoError("Impossible de lire la photo de référence. Essaie un fichier JPG ou PNG.");
  }
}
