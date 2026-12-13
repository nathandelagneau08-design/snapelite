import {
  ImageEditProvider,
  ImageEditRequest,
  ImageEditResult,
  ProviderError,
} from "./types";

const REFERENCE_NOTE =
  "The first image is the photo to edit. The following image(s) are REFERENCE photos of the exact item the user wants: reproduce that exact item (same design, shape, color, material, details, logos) in the edit. Never copy the reference photo's background, lighting or composition: only the item itself.";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Famille Nano Banana (Gemini Image). Modèle configurable via GEMINI_IMAGE_MODEL.
 * Les modèles Gemini 3+ acceptent imageConfig.imageSize (1K/2K/4K) : on choisit
 * la résolution d'après la photo d'origine, pour que la zone retouchée ne soit
 * pas plus floue que le reste une fois réinjectée dans la photo.
 */
export class GeminiProvider implements ImageEditProvider {
  readonly id = "gemini";

  constructor(
    private readonly apiKey: string | undefined,
    private readonly model: string,
    private readonly maxImageSize: "1K" | "2K" | "4K",
  ) {}

  async editImage(req: ImageEditRequest): Promise<ImageEditResult> {
    if (!this.apiKey) {
      throw new ProviderError(
        "GEMINI_API_KEY manquante dans .env.local",
        "missing_api_key",
      );
    }

    const imageConfig: Record<string, string> = { aspectRatio: req.aspectRatio };
    if (!this.model.startsWith("gemini-2.5")) {
      imageConfig.imageSize = pickImageSize(req.sourceLongEdge, this.maxImageSize);
    }

    let response: Response;
    try {
      response = await fetch(`${API_BASE}/${this.model}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        signal: AbortSignal.timeout(240_000),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { inline_data: { mime_type: req.mimeType, data: req.imageBase64 } },
                ...(req.references ?? []).map((r) => ({ inline_data: { mime_type: r.mimeType, data: r.imageBase64 } })),
                { text: req.references?.length ? `${REFERENCE_NOTE}\n\n${req.prompt}` : req.prompt },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ["IMAGE"],
            imageConfig,
          },
        }),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new ProviderError("Le modèle a mis trop de temps à répondre.", "timeout");
      }
      throw new ProviderError(`Erreur réseau Gemini : ${String(err)}`);
    }

    if (!response.ok) {
      const body = await response.text();
      if (response.status === 402 || response.status === 429) {
        // Crédits ou quota Google épuisés : détail dans les logs serveur, message simple pour l'utilisateur.
        console.error(`Gemini a répondu ${response.status} : ${body.slice(0, 400)}`);
        throw new ProviderError("Le service de génération est momentanément indisponible. Réessaie dans quelques minutes.", "upstream_error");
      }
      throw new ProviderError(
        `Gemini a répondu ${response.status} : ${body.slice(0, 400)}`,
        response.status === 400 ? "provider_refused" : "upstream_error",
      );
    }

    const data = await response.json();
    type Part = { text?: string; thought?: boolean; inlineData?: { data?: string; mimeType?: string } };
    const parts: Part[] = data?.candidates?.[0]?.content?.parts ?? [];

    // Les modèles "thinking" renvoient aussi des images de brouillon (thought: true) : on garde la dernière image finale.
    const finalImage = parts.filter((p) => p.inlineData?.data && !p.thought).pop();
    if (finalImage?.inlineData?.data) {
      return {
        imageBase64: finalImage.inlineData.data,
        mimeType: finalImage.inlineData.mimeType ?? "image/png",
      };
    }

    const reason = data?.candidates?.[0]?.finishReason ?? data?.promptFeedback?.blockReason;
    const text = parts.find((p) => p.text && !p.thought)?.text;
    throw new ProviderError(
      text
        ? `Le modèle a refusé la demande : ${text.slice(0, 300)}`
        : `Le modèle n'a renvoyé aucune image${reason ? ` (${reason})` : ""}.`,
      "provider_refused",
    );
  }
}

function pickImageSize(longEdge: number, max: "1K" | "2K" | "4K"): "1K" | "2K" | "4K" {
  const wanted = longEdge >= 2600 ? "4K" : longEdge >= 1300 ? "2K" : "1K";
  const order = ["1K", "2K", "4K"] as const;
  return order[Math.min(order.indexOf(wanted), order.indexOf(max))];
}
