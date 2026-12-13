import {
  ImageEditProvider,
  ImageEditRequest,
  ImageEditResult,
  ProviderError,
} from "./types";

const API_BASE = "https://api.bfl.ai/v1";

/**
 * FLUX.1 Kontext [pro] (Black Forest Labs) : second moteur, utile comme
 * solution de repli si Gemini refuse une demande, ou pour comparer le rendu.
 * API asynchrone : on poste la requête puis on sonde (polling) le résultat.
 */
export class FluxKontextProvider implements ImageEditProvider {
  readonly id = "flux-kontext";

  constructor(
    private readonly apiKey: string | undefined,
    private readonly endpoint: string = "flux-kontext-pro",
  ) {}

  async editImage(req: ImageEditRequest): Promise<ImageEditResult> {
    if (!this.apiKey) {
      throw new ProviderError(
        "FLUX_API_KEY manquante dans .env.local",
        "missing_api_key",
      );
    }

    const submitRes = await fetch(`${API_BASE}/${this.endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-key": this.apiKey,
      },
      body: JSON.stringify({
        prompt: req.prompt,
        input_image: req.imageBase64,
        aspect_ratio: req.aspectRatio,
        output_format: "png",
      }),
    });

    if (!submitRes.ok) {
      const body = await submitRes.text();
      throw new ProviderError(
        `FLUX a répondu ${submitRes.status}: ${body.slice(0, 500)}`,
        "upstream_error",
      );
    }

    const { id, polling_url } = (await submitRes.json()) as {
      id: string;
      polling_url: string;
    };

    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
      await sleep(1000);

      const pollRes = await fetch(`${polling_url}?id=${id}`, {
        headers: { "x-key": this.apiKey! },
      });
      if (!pollRes.ok) continue;

      const poll = (await pollRes.json()) as {
        status: string;
        result?: { sample?: string };
      };

      if (poll.status === "Ready" && poll.result?.sample) {
        return this.downloadAsBase64(poll.result.sample);
      }
      if (poll.status === "Error" || poll.status === "Failed") {
        throw new ProviderError("FLUX a échoué à générer l'image", "provider_refused");
      }
    }

    throw new ProviderError("Délai dépassé (FLUX Kontext)", "timeout");
  }

  private async downloadAsBase64(url: string): Promise<ImageEditResult> {
    const res = await fetch(url);
    if (!res.ok) {
      throw new ProviderError("Impossible de télécharger le résultat FLUX");
    }
    const mimeType = res.headers.get("content-type") ?? "image/png";
    const buffer = Buffer.from(await res.arrayBuffer());
    return { imageBase64: buffer.toString("base64"), mimeType };
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
