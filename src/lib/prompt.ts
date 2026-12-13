/**
 * Prompt engineering : un modèle vision regarde la photo AVANT la retouche et
 * transforme la demande brute ("ajoute une Rolex Daytona à mon poignet droit")
 * en instruction précise pour le modèle image : emplacement exact dans CETTE
 * photo, détails authentiques de l'objet, taille réelle, lumière observée.
 * C'est ce qui évite l'objet "collé" : le modèle image reçoit une description
 * de la lumière et de la perspective réelles au lieu de devoir les deviner.
 */

const ANALYST_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-3.8-flash";

const PRESERVATION_CLAUSE =
  "Keep everything else in the image exactly the same: do not change the person's face, identity, skin, hair, body, pose, hands, clothing, the background, the framing, the perspective, or the colors and lighting of the rest of the photo.";

const ANALYST_INSTRUCTIONS = `You write image-editing instructions for a state-of-the-art photo editing model.
A user sends a real smartphone photo and a short request, usually in French, to add or replace a luxury item (watch, car, bag, jewelry, clothing...).
Look carefully at the photo, then write ONE precise editing instruction in English. No preamble, no markdown, no bullet points, 120 to 220 words.

The instruction must:
1. State exactly what to add, replace or remove, and pinpoint where it is in THIS photo (which person, which hand or wrist, which object, which part of the frame). Left and right are from the person's own point of view; if the photo is a mirror selfie, account for the mirror inversion.
2. Describe the requested item with authentic real-world details (exact model, materials, finishes, colors, proportions, distinctive design features) so it reads as the genuine article, not a generic look-alike.
3. Give its correct real-world size relative to the person and the scene, the right orientation for this camera angle, and how it physically sits (strap wrapped snugly around the wrist and partly hidden under the sleeve, tires resting on the ground, handle held in the fingers...). For a replacement, the new object takes a plausible footprint, the old one disappears completely, and any revealed background is rebuilt coherently.
4. Describe the lighting you actually observe in the photo (direction, hardness, color temperature, intensity, colored light from the surroundings) and require the item to be lit identically, with matching contact shadows, ambient occlusion and reflections of the real surroundings on metal, glass and glossy paint.
5. Require the same capture characteristics as the rest of the photo: same focus plane and depth of field, same sharpness, any motion blur, sensor noise, white balance, color grading and JPEG compression, so the item is not cleaner, sharper or more saturated than its surroundings.
6. Forbid any added text, watermark or extra object.
7. End with exactly this sentence: "${PRESERVATION_CLAUSE}"`;

export async function buildEditInstruction(
  imageBase64: string,
  mimeType: string,
  userRequest: string,
  references: { imageBase64: string; mimeType: string }[] = [],
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallbackInstruction(userRequest);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${ANALYST_MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: ANALYST_INSTRUCTIONS }] },
          contents: [
            {
              role: "user",
              parts: [
                { inline_data: { mime_type: mimeType, data: imageBase64 } },
                ...references.map((r) => ({ inline_data: { mime_type: r.mimeType, data: r.imageBase64 } })),
                {
                  text: `${references.length ? "The first image is the photo to edit; the following image(s) are reference photos of the exact item the user wants. Describe that item faithfully from the reference (design, color, material, details). " : ""}User request: "${userRequest}"`,
                },
              ],
            },
          ],
          generationConfig: { maxOutputTokens: 4096 },
        }),
      },
    );
    if (!res.ok) return fallbackInstruction(userRequest);

    const data = await res.json();
    const parts: { text?: string; thought?: boolean }[] =
      data?.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .filter((p) => p.text && !p.thought)
      .map((p) => p.text)
      .join("")
      .trim();

    if (!text) return fallbackInstruction(userRequest);
    return text.includes(PRESERVATION_CLAUSE) ? text : `${text}\n\n${PRESERVATION_CLAUSE}`;
  } catch {
    // L'analyse est une amélioration : sans elle, le template reste exploitable.
    return fallbackInstruction(userRequest);
  }
}

function fallbackInstruction(userRequest: string): string {
  return `Edit this photo according to this request (in French): "${userRequest.trim()}".
Make the added or replaced item look like the genuine real-world product, at its true real-world size and with the correct perspective for this camera angle. Light it exactly like the rest of the photo (same light direction, color temperature and intensity), with matching contact shadows and reflections of the real surroundings. Match the photo's focus, depth of field, sharpness, sensor noise, white balance and color grading so the item is not cleaner or sharper than its surroundings. Do not add any text, watermark or extra object.
${PRESERVATION_CLAUSE}`;
}
