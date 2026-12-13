import { ImageEditProvider } from "./types";
import { GeminiProvider } from "./gemini";
import { FluxKontextProvider } from "./flux-kontext";

const registry: Record<string, () => ImageEditProvider> = {
  gemini: () =>
    new GeminiProvider(
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3",
      (process.env.GEMINI_MAX_IMAGE_SIZE as "1K" | "2K" | "4K") || "4K",
    ),
  "flux-kontext": () => new FluxKontextProvider(process.env.FLUX_API_KEY),
};

/** Moteur choisi via IMAGE_PROVIDER (défaut : gemini). */
export function getProvider(): ImageEditProvider {
  const id = process.env.IMAGE_PROVIDER || "gemini";
  const factory = registry[id];
  if (!factory) {
    throw new Error(
      `IMAGE_PROVIDER inconnu : "${id}". Valeurs possibles : ${Object.keys(registry).join(", ")}`,
    );
  }
  return factory();
}
