import { getProvider } from "./providers";
import { buildEditInstruction } from "./prompt";
import { prepareReference, preparePhoto } from "./image";
import { compositeEdit } from "./composite";
import { needsRefinement, refineRegion } from "./refine";

export interface EditOutput {
  jpeg: Buffer;
  width: number;
  height: number;
  instruction: string;
  mode: "masked" | "full";
  coverage: number;
  /** Sortie brute du modèle et masque, pour le débogage uniquement. */
  debug?: { generated: Buffer; maskPng?: Buffer };
}

export async function runEdit(
  photo: Buffer,
  userRequest: string,
  opts: { debug?: boolean; instruction?: string; refine?: boolean; reference?: Buffer } = {},
): Promise<EditOutput> {
  const prepared = await preparePhoto(photo);

  const references = opts.reference ? [await prepareReference(opts.reference)] : [];

  const instruction =
    opts.instruction ??
    (await buildEditInstruction(prepared.modelImageBase64, prepared.modelMimeType, userRequest, references));

  const result = await getProvider().editImage({
    imageBase64: prepared.modelImageBase64,
    mimeType: prepared.modelMimeType,
    prompt: instruction,
    aspectRatio: prepared.aspectRatio,
    sourceLongEdge: Math.max(prepared.width, prepared.height),
    references,
  });

  const generated = Buffer.from(result.imageBase64, "base64");
  // Première passe sans harmonisation : sert à localiser l'objet et à nourrir la passe de finition.
  // Par défaut : 2 appels Gemini par retouche (analyse + génération). La finition (3e appel) est facultative.
  const wantRefine = opts.refine ?? process.env.ENABLE_REFINE === "1";
  let composite = await compositeEdit(prepared.original, generated, { debug: opts.debug, harmonize: !wantRefine });

  // Passe de finition : redessine de près les petits objets (montre, bijou…) pour leurs détails.
  let jpeg: Buffer | null = null;
  if (wantRefine && composite.mode === "masked" && needsRefinement(composite.rect, composite.width, composite.height)) {
    try {
      jpeg = await refineRegion(composite.buffer, prepared.original, composite.rect, composite.width, composite.height, userRequest, instruction, references);
    } catch (err) {
      console.error("Passe de finition ignorée :", err);
    }
  }
  if (!jpeg && wantRefine) {
    // Pas de finition (grand objet ou échec) : on refait l'assemblage avec l'harmonisation complète.
    composite = await compositeEdit(prepared.original, generated, { debug: opts.debug });
  }
  jpeg ??= composite.buffer;

  return {
    jpeg,
    width: composite.width,
    height: composite.height,
    instruction,
    mode: composite.mode,
    coverage: composite.coverage,
    debug: opts.debug ? { generated, maskPng: composite.maskPng } : undefined,
  };
}
