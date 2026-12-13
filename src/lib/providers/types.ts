/**
 * Contrat commun à tous les moteurs d'édition d'image.
 * Permet de changer de modèle en ne touchant qu'à la variable d'env IMAGE_PROVIDER.
 */
export interface ImageEditRequest {
  /** Photo source encodée en base64, sans le préfixe "data:...;base64," */
  imageBase64: string;
  mimeType: string;
  /** Instruction d'édition finale (déjà rédigée par l'étape d'analyse). */
  prompt: string;
  /** Ratio cible, au format "3:4", choisi au plus proche de la photo d'origine. */
  aspectRatio: string;
  /** Plus grand côté de la photo d'origine, pour choisir la résolution de sortie. */
  sourceLongEdge: number;
  /** Photo(s) de référence fournie(s) par l'utilisateur : l'objet exact à reproduire. */
  references?: { imageBase64: string; mimeType: string }[];
}

export interface ImageEditResult {
  imageBase64: string;
  mimeType: string;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "missing_api_key"
      | "provider_refused"
      | "timeout"
      | "upstream_error" = "upstream_error",
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export interface ImageEditProvider {
  readonly id: string;
  editImage(req: ImageEditRequest): Promise<ImageEditResult>;
}
