import sharp from "sharp";
import { compositeEdit, type Rect } from "./composite";
import { getProvider } from "./providers";

/**
 * Passe de finition. Sur une photo entière, un petit objet (une montre, un bijou, un sac au loin)
 * n'occupe que quelques dizaines de pixels dans l'image vue par le modèle : ses détails sont
 * approximatifs. On re-photographie donc la zone de près : un carré autour de l'objet est envoyé
 * au modèle, qui le redessine avec toute sa résolution, puis le résultat est réinjecté
 * (même harmonisation de netteté, de grain et de tons que la première passe).
 */

/** En dessous de cette part du grand côté, l'objet est "petit" et gagne à être redessiné de près. */
const SMALL_OBJECT_RATIO = 0.5;
const CONTEXT_FACTOR = 2.4;
const MIN_SIDE = 256;
const MODEL_SIDE = 1024;

export function needsRefinement(rect: Rect | null | undefined, W: number, H: number): rect is Rect {
  return !!rect && Math.max(rect.w, rect.h) < SMALL_OBJECT_RATIO * Math.max(W, H);
}

/**
 * `draft` : première passe, collée sans harmonisation (objet net, tel que dessiné).
 * `original` : la vraie photo. L'harmonisation (netteté, grain, tons) n'est appliquée qu'une fois,
 * à la fin, entre la photo d'origine et la version finale redessinée : sinon l'objet serait flouté deux fois.
 */
export async function refineRegion(
  draft: Buffer,
  original: Buffer,
  rect: Rect,
  W: number,
  H: number,
  userRequest: string,
  instruction: string,
  references: { imageBase64: string; mimeType: string }[] = [],
): Promise<Buffer | null> {
  const side = Math.min(Math.min(W, H), Math.max(MIN_SIDE, Math.round(Math.max(rect.w, rect.h) * CONTEXT_FACTOR)));
  const x = clamp(Math.round(rect.x + rect.w / 2 - side / 2), 0, W - side);
  const y = clamp(Math.round(rect.y + rect.h / 2 - side / 2), 0, H - side);

  const area = { left: x, top: y, width: side, height: side };
  const crop = await sharp(draft).extract(area).jpeg({ quality: 97 }).toBuffer();
  const originalCrop = await sharp(original).extract(area).jpeg({ quality: 97 }).toBuffer();
  const sent = await sharp(crop)
    .resize(MODEL_SIDE, MODEL_SIDE, { kernel: "lanczos3" })
    .jpeg({ quality: 95 })
    .toBuffer();

  const generated = await getProvider().editImage({
    imageBase64: sent.toString("base64"),
    mimeType: "image/jpeg",
    aspectRatio: "1:1",
    sourceLongEdge: MODEL_SIDE,
    references,
    prompt: refinementPrompt(userRequest, instruction),
  });

  const merged = await compositeEdit(originalCrop, Buffer.from(generated.imageBase64, "base64"));
  if (merged.mode !== "masked") return null;

  return sharp(original)
    .composite([{ input: merged.buffer, left: x, top: y }])
    .jpeg({ quality: 93, chromaSubsampling: "4:2:0" })
    .toBuffer();
}

function refinementPrompt(userRequest: string, instruction: string): string {
  return `This is a close-up crop of a real photograph. A retouch was already applied to it: "${userRequest.trim()}". The item is already roughly in place, but it is not yet perfect.

Re-render ONLY that item, at the highest possible fidelity to the genuine real-world product: every authentic detail (dial, markers, bezel, bracelet links, logo placement, stitching, hardware, grille, badges, wheels, paint, materials) must be exact and crisp where the photo's own sharpness allows it. Keep its position, size, angle and perspective.

Make it belong in the scene perfectly: light it exactly like the rest of this crop (same direction, hardness, color temperature and intensity), add the physically correct contact shadows and soft occlusion where it touches skin, fabric or surfaces, and show faithful reflections of the real surroundings on metal, glass and glossy surfaces. Match this photo's own focus, softness, sensor grain, white balance and compression, so the item is never cleaner, sharper or more saturated than what is around it.

Editing brief used for the first pass, for reference: ${instruction.split("\n")[0].slice(0, 900)}

Do not change anything else: the person, skin, hair, clothing, background, framing and colors must stay identical. No text, watermark or extra object.`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
